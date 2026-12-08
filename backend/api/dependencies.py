from __future__ import annotations

import hashlib
import hmac
import logging
from datetime import datetime, timedelta, UTC
from typing import Annotated

from keycloak import (
    KeycloakAdmin,
    KeycloakAuthenticationError,
    KeycloakConnectionError,
    KeycloakOpenID,
    KeycloakOpenIDConnection,
)
from fastapi import Depends, HTTPException, Request
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .config import settings
from api.database import get_sql
from agents.base.usage import UsageContext, usage_context
from api.models import AiUsage, User
from api.enums import UserRole

log = logging.getLogger(__name__)

oauth2_bearer = OAuth2PasswordBearer(tokenUrl="/api/v1/auth/token", auto_error=False)

# Keycloak realm role names → DB enum
_KC_ROLE_MAP: dict[str, UserRole] = {
    "superadmin": UserRole.superadmin,
    "guarantor": UserRole.guarantor,
    "lector": UserRole.lector,
    "user": UserRole.user,
}

# Priority order (index = weight, higher wins)
_ROLE_PRIORITY: list[str] = ["user", "lector", "guarantor", "superadmin"]

_ROLE_SYNC_TTL = timedelta(minutes=5)


def _resolve_highest_role(role_names: list[str]) -> UserRole:
    """Pick the highest application role from a list of realm role names."""
    best = UserRole.user
    best_idx = 0
    for name in role_names:
        if name in _KC_ROLE_MAP:
            idx = _ROLE_PRIORITY.index(name)
            if idx > best_idx:
                best_idx = idx
                best = _KC_ROLE_MAP[name]
    return best


def _get_admin_client() -> KeycloakAdmin:
    """Create a KeycloakAdmin authenticated via client credentials.

    Both authentication and queries happen in the same realm (praktikai-dev).
    The 'app' client must have Service Accounts Enabled + realm-management roles.
    """
    connection = KeycloakOpenIDConnection(
        server_url=settings.keycloak.server_url,
        client_id=settings.keycloak.client_id,
        client_secret_key=settings.keycloak.client_secret,
        realm_name=settings.keycloak.realm_name,
    )
    return KeycloakAdmin(connection=connection)


def _fetch_roles_from_admin_api(user_sub: str) -> UserRole | None:
    """Fetch realm roles for a user via Keycloak Admin REST API.

    Returns None if the Admin API fails — callers keep the stored role
    and retry on the next request (no silent demotion to ``user``).
    """
    try:
        admin = _get_admin_client()
        realm_roles = admin.get_realm_roles_of_user(user_id=user_sub)
        role_names = [r["name"] for r in realm_roles]
        return _resolve_highest_role(role_names)
    except Exception:
        log.exception("Failed to fetch roles from Admin API for user %s", user_sub)
        return None


def _keycloak_unavailable() -> HTTPException:
    return HTTPException(status_code=503, detail="Keycloak není dostupný")


class Auth:
    def __init__(self):
        try:
            self.keycloak_openid = KeycloakOpenID(
                server_url=settings.keycloak.server_url,
                client_id=settings.keycloak.client_id,
                realm_name=settings.keycloak.realm_name,
                client_secret_key=settings.keycloak.client_secret,
            )
        except Exception:
            log.warning("Nepodařilo se inicializovat Keycloak", exc_info=True)
            self.keycloak_openid = None

    def _client(self) -> KeycloakOpenID:
        """Keycloak klient, nebo 503, když se při startu nepodařilo inicializovat."""
        if self.keycloak_openid is None:
            raise _keycloak_unavailable()
        return self.keycloak_openid

    def get_token(self, username: str, password: str) -> dict:
        try:
            token: dict = self._client().token(
                username=username, password=password, grant_type="password"
            )
            return token
        except KeycloakAuthenticationError as e:
            raise HTTPException(
                status_code=401,
                detail="Neplatné přihlašovací údaje",
                headers={"WWW-Authenticate": "Bearer"},
            ) from e
        except KeycloakConnectionError as e:
            raise _keycloak_unavailable() from e

    def get_current_user(
        self,
        token: Annotated[str, Depends(oauth2_bearer)],
        db: Annotated[Session, Depends(get_sql)],
    ) -> User:
        """Validate token and return the DB user.

        Token is used ONLY for authentication (identity via sub).
        Roles are NEVER read from the JWT — they come from the DB
        (synced via Admin API on login).
        """
        if not token:
            raise HTTPException(
                status_code=401,
                detail="Neplatné přihlašovací údaje",
                headers={"WWW-Authenticate": "Bearer"},
            )

        invalid_token = HTTPException(
            status_code=401,
            detail="Token je neplatný nebo expiroval",
            headers={"WWW-Authenticate": "Bearer"},
        )
        kc = self._client()
        try:
            token_info: dict = kc.introspect(token)
            if not token_info.get("active", False):
                raise invalid_token
            user_info: dict = kc.userinfo(token)
        except KeycloakAuthenticationError as e:
            raise invalid_token from e
        except KeycloakConnectionError as e:
            raise _keycloak_unavailable() from e

        sub: str = user_info["sub"]

        user: User | None = db.scalar(select(User).where(User.sub == sub))

        now = datetime.now(UTC)

        if user is None:
            # First request — sync role from Admin API
            resolved_role = _fetch_roles_from_admin_api(sub)
            user = _create_user(db, user_info, resolved_role, now)
        else:
            last_synced = user.last_synced_at
            if last_synced is not None and last_synced.tzinfo is None:
                # Older rows may have been stored as naive UTC; treat them as UTC.
                last_synced = last_synced.replace(tzinfo=UTC)
            if last_synced is None or now - last_synced > _ROLE_SYNC_TTL:
                resolved_role = _fetch_roles_from_admin_api(sub)
                if resolved_role is not None and resolved_role != user.role:
                    log.info(
                        "Refreshing user role: %s %s -> %s",
                        sub,
                        user.role,
                        resolved_role,
                    )
                    user.role = resolved_role
                if resolved_role is not None:
                    user.last_synced_at = now
                    db.commit()

        if not user.is_active:
            raise HTTPException(status_code=403, detail="Account deactivated")

        return user

    def sync_user_from_token(self, token_str: str, db: Session) -> User:
        """Create or update a user from a Keycloak access token.

        Called on login (/auth/token and /auth/sync).
        JWT is used only to identify the user (sub).
        Roles are fetched from Keycloak Admin REST API.
        """
        try:
            user_info: dict = self._client().userinfo(token_str)
        except (KeycloakAuthenticationError, KeycloakConnectionError):
            return None

        sub: str = user_info["sub"]
        email: str = user_info.get("email", "")
        name: str | None = user_info.get("name")
        user: User | None = db.scalar(select(User).where(User.sub == sub))
        if user is not None and not user.is_active:
            raise HTTPException(status_code=403, detail="Account deactivated")

        resolved_role = _fetch_roles_from_admin_api(sub)
        now = datetime.now(UTC)
        if user is None:
            user = _create_user(db, user_info, resolved_role, now)
        else:
            user.email = email
            if not user.display_name and name:
                user.display_name = name
            if resolved_role is not None:
                user.role = resolved_role
                user.last_synced_at = now
            try:
                db.commit()
            except IntegrityError as e:
                # Nový e-mail z Keycloaku už má jiný řádek (uq_user_email)
                db.rollback()
                log.warning("Login sub=%s: e-mail %s patří jinému účtu", sub, email)
                raise HTTPException(
                    status_code=409, detail="E-mail už patří jinému účtu"
                ) from e
        db.refresh(user)
        return user


def _create_user(
    db: Session, user_info: dict, role: UserRole | None, now: datetime
) -> User:
    """Založí uživatele z Keycloak userinfo a commitne.

    Když už v DB je řádek se stejným e-mailem (jiné ``sub``), vrátí 409.
    Účet se podle e-mailu nepřebírá: e-mail z Keycloaku není ověřený.
    """
    sub: str = user_info["sub"]
    email: str = user_info.get("email", "")
    user = User(
        sub=sub,
        email=email,
        display_name=user_info.get("name"),
        # Admin API selhalo: zatím user, last_synced_at None => role se zkusí hned znovu
        role=role or UserRole.user,
        last_synced_at=now if role else None,
    )
    db.add(user)
    try:
        db.commit()
        return user
    except IntegrityError:
        db.rollback()

    # Souběžný první login stejného uživatele: řádek se stejným sub už založil druhý request.
    existing = db.scalar(select(User).where(User.sub == sub))
    if existing is not None:
        return existing
    log.warning("Nelze založit uživatele sub=%s email=%s: kolize v DB", sub, email)
    raise HTTPException(
        status_code=409,
        detail="Účet s tímto e-mailem už existuje",
    )


ROLE_HIERARCHY: dict[str, int] = {
    "superadmin": 4,
    "guarantor": 3,
    "lector": 2,
    "user": 1,
}


def require_role(min_role: str):
    min_level: int = ROLE_HIERARCHY.get(min_role, 0)

    def checker(user: Annotated[User, Depends(auth.get_current_user)]):
        user_level = ROLE_HIERARCHY.get(user.role, 0)
        if user_level < min_level:
            raise HTTPException(status_code=403, detail="Nedostatečná oprávnění")

    return Depends(checker)


auth = Auth()
CurrentUser = Annotated[User, Depends(auth.get_current_user)]


def get_optional_user(
    token: Annotated[str | None, Depends(oauth2_bearer)],
    db: Annotated[Session, Depends(get_sql)],
) -> User | None:
    """Přihlášený uživatel pro veřejné endpointy; None bez tokenu nebo s neplatným tokenem.

    Výpadek Keycloaku (503) a deaktivovaný účet (403) se propagují, aby se
    přihlášený nepočítal jako anonym.
    """
    if not token:
        return None
    try:
        return auth.get_current_user(token, db)
    except HTTPException as e:
        if e.status_code == 401:
            return None
        raise


OptionalUser = Annotated[User | None, Depends(get_optional_user)]


def is_staff(user: User | None) -> bool:
    """Lektor a výš (lektor, garant, superadmin)."""
    return (
        user is not None
        and ROLE_HIERARCHY.get(user.role, 0) >= ROLE_HIERARCHY["lector"]
    )


async def ai_budget(
    request: Request,
    user: Annotated[User, Depends(auth.get_current_user)],
    db: Annotated[Session, Depends(get_sql)],
) -> None:
    """Připíše AI tokeny requestu uživateli a hlídá denní limit role user.

    Musí být async: ContextVar nastavený v sync dependency (threadpool)
    by se do endpointu nepropsal.
    """
    usage_context.set(UsageContext(user_id=user.user_id, endpoint=request.url.path))
    _check_daily_ai_limit(request, user, db)


async def optional_ai_budget(
    request: Request,
    user: OptionalUser,
    db: Annotated[Session, Depends(get_sql)],
) -> None:
    """Varianta ai_budget pro veřejné endpointy (wiki chat).

    Přihlášenému připíše tokeny a hlídá denní limit stejně jako ai_budget.
    Anonymní volání se zapíše s user_id = NULL a s HMAC IP adresy, podle něj
    se hlídá limit počtu dotazů bez přihlášení (settings.wiki.anon_question_limit).
    """

    # příhlašený uživatel
    if user is not None:
        usage_context.set(UsageContext(user_id=user.user_id, endpoint=request.url.path))
        _check_daily_ai_limit(request, user, db)
        return

    # nepřihlášený uživatel
    ip_hash = _hash_ip(_client_ip(request))
    usage_context.set(
        UsageContext(user_id=None, endpoint=request.url.path, ip_hash=ip_hash)
    )
    _check_anon_question_limit(request, ip_hash, db)


def _client_ip(request: Request) -> str:
    """Vrátí IP adresu klienta s ohledem na důvěryhodné proxy.

    Args:
        request: Aktuální request.

    Identifikuje IP podle proxy (Next), a ignoruje položky které by si mohl klient připast sám
    """
    # kolik proxin stojí před API
    hops = settings.trusted_proxy_hops
    forwarded = request.headers.get("x-forwarded-for")
    if hops > 0 and forwarded:
        parts = [p.strip() for p in forwarded.split(",") if p.strip()]
        if parts:
            # vybrání první důvěryhodné IP
            return parts[-hops] if len(parts) >= hops else parts[0]
    return request.client.host if request.client else "unknown"


def _hash_ip(ip: str) -> str:
    """Vrátí HMAC-SHA256 (hex) IP adresy, aby se do DB neukládala čitelná IP.

    Args:
        ip: IP adresa klienta.

    Klíč je settings.wiki.anon_ip_salt, prázdný = KEYCLOAK__CLIENT_SECRET.
    """
    key = settings.wiki.anon_ip_salt or settings.keycloak.client_secret
    return hmac.new(key.encode(), ip.encode(), hashlib.sha256).hexdigest()


def _check_anon_question_limit(request: Request, ip_hash: str, db: Session) -> None:
    """Vyhodí 429, pokud nepřihlášený návštěvník vyčerpal limit dotazů.

    Args:
        request: Aktuální request — počítají se záznamy ai_usage se stejným endpointem.
        ip_hash: HMAC IP adresy návštěvníka (viz _hash_ip).
        db: DB session.

    Jeden dotaz wiki chatu = jedno LLM volání = jeden řádek ai_usage, takže
    stačí počet řádků za posledních settings.wiki.anon_window_hours.
    Limit settings.wiki.anon_question_limit, 0 = vypnuto.
    """
    limit = settings.wiki.anon_question_limit
    if not limit:
        return

    since = datetime.now(UTC) - timedelta(hours=settings.wiki.anon_window_hours)
    used = db.scalar(
        select(func.count()).where(
            AiUsage.ip_hash == ip_hash,
            AiUsage.user_id.is_(None),
            AiUsage.endpoint == request.url.path,
            AiUsage.created_at >= since,
        )
    )
    if used >= limit:
        raise HTTPException(
            status_code=429,
            detail=(
                f"Bez přihlášení můžete položit nejvýše {limit} dotazy. "
                "Pro další dotazy se prosím přihlaste."
            ),
        )


def _check_daily_ai_limit(request: Request, user: User, db: Session) -> None:
    """Vyhodí 429, pokud uživatel s rolí user vyčerpal denní limit AI tokenů.

    Args:
        request: Aktuální request — GET se nepočítá.
        user: Uživatel, jehož spotřeba za posledních 24 h se sčítá.
        db: DB session.

    Limit je settings.ai_daily_token_limit, 0 = vypnuto. Ostatní role limit nemají.
    """
    limit = settings.ai_daily_token_limit
    if not limit or user.role != UserRole.user or request.method == "GET":
        return

    used = db.scalar(
        select(
            func.coalesce(func.sum(AiUsage.input_tokens + AiUsage.output_tokens), 0)
        ).where(
            AiUsage.user_id == user.user_id,
            AiUsage.created_at >= datetime.now(UTC) - timedelta(days=1),
        )
    )
    if used >= limit:
        raise HTTPException(
            status_code=429,
            detail="Vyčerpali jste denní limit AI. Zkuste to znovu později.",
        )
