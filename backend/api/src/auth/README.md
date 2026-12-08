# Přihlášení (`auth`)

Identitu uživatele drží Keycloak, aplikace má vlastní kopii v tabulce `user`. Tato složka řeší přihlášení, synchronizaci uživatele a role z Keycloaku do DB a profil přihlášeného uživatele (jméno, AI styl, e-mailové notifikace).

Logika ověření tokenu a role je v `api/dependencies.py`. Router tady je tenký.

Netechnický popis pro uživatele (indexuje ho wiki chat): [wiki.md](wiki.md).

## Pojmy

| Pojem | Význam |
| --- | --- |
| `sub` | ID uživatele v Keycloaku. Podle něj se páruje řádek v `user` (unikátní, `uq_user_sub`). |
| Realm role | Role v Keycloaku: `user`, `lector`, `guarantor`, `superadmin`. Jiné role se ignorují. |
| `User.role` | Jediná role v DB. Nejvyšší z realm rolí (`_resolve_highest_role`), bez role = `user`. |
| `last_synced_at` | Kdy se role naposledy načetla z Keycloaku. |
| Admin API | Keycloak Admin REST API. Odtud se čtou role (`_fetch_roles_from_admin_api`), ne z JWT. |
| `CurrentUser` | FastAPI dependency `auth.get_current_user`. Vrací `User` z DB. |
| `OptionalUser` | Jako `CurrentUser`, ale bez tokenu nebo s neplatným tokenem (401) vrátí `None`. Výpadek Keycloaku (503) a deaktivovaný účet (403) propustí dál. Pro veřejné endpointy. |
| `require_role(min)` | Pustí roli `min` a vyšší, jinak 403. Pořadí `user` < `lector` < `guarantor` < `superadmin` (`ROLE_HIERARCHY`). |
| `ai_budget` | Dependency na routerech `agents` a `assessments`. Počítá AI tokeny a hlídá denní limit. |
| `optional_ai_budget` | Totéž pro veřejný wiki chat. Přihlášenému počítá tokeny i limit, anonymní volání zapíše s `user_id = NULL` a HMAC IP (`ip_hash`) a pustí nejvýš `WIKI__ANON_QUESTION_LIMIT` dotazů za `WIKI__ANON_WINDOW_HOURS` z jedné IP na stejný endpoint (jinak 429). |
| notifikace | E-mail o události kurzu (`NotificationEvent`). Katalog událostí, rolí a povinných notifikací je `EVENT_CATALOG` v `api/notifications/preferences.py`. |
| opt-out | Vypnutá notifikace = řádek v `notification_opt_out`. Bez řádku je notifikace zapnutá. |

## Endpointy

Prefix `/api/v1`. „Kdo“ = minimální role na routeru, další kontroly viz [Oprávnění](#oprávnění). Router je v `api/src/routers.py` zapojený bez závislosti, přihlášení vyžaduje až `CurrentUser` na endpointu.

| Metoda | Cesta | `operation_id` | Kdo | Co dělá |
| --- | --- | --- | --- | --- |
| POST | `/auth/token` | `auth_token` | kdokoli | Login jménem a heslem (form), vrací token Keycloaku. Bez platných údajů 401, nedostupný Keycloak 503. |
| POST | `/auth/sync` | `sync_user` | kdokoli s tokenem | Po PKCE loginu založí / aktualizuje uživatele v DB. Selhání `userinfo` = 401. |
| GET | `/auth/me` | `get_current_user` | přihlášený | Vrátí přihlášeného uživatele (`UserResponse`). |
| GET | `/auth/profile/ai-style` | `get_profile_ai_style` | přihlášený | AI styl jako `{kód osy: kód nastavení}`. |
| PATCH | `/auth/profile/ai-style` | `update_profile_ai_style` | přihlášený | Změní AI styl, neuvedené osy zůstanou. Chybná dvojice = 400. |
| PUT | `/auth/profile/name` | `update_profile_name` | přihlášený | Změní `display_name` (1–255 znaků, jinak 422). |
| GET | `/auth/profile/notifications` | `get_notification_preferences` | přihlášený | Notifikace relevantní pro roli uživatele, se stavem zapnuto / povinná. |
| PUT | `/auth/profile/notifications` | `update_notification_preferences` | přihlášený | Zapne nebo vypne notifikace. Povinné a pro roli nerelevantní se ignorují. |
| GET | `/auth/profile/notifications/history` | `get_email_history` | přihlášený | Stránkovaná historie odeslaných e-mailů, nejnovější první. |

Endpointy s `CurrentUser` vracejí 401 bez tokenu nebo s neplatným či neaktivním tokenem, 503 při nedostupném Keycloaku (i když se klient nepovedlo inicializovat při startu) a 403 u deaktivovaného účtu.

## Tok

```mermaid
sequenceDiagram
    participant FE as Frontend
    participant API
    participant KC as Keycloak
    participant DB
    alt heslo
        FE->>API: POST /auth/token (username, password)
        API->>KC: token (grant_type=password)
    else PKCE
        FE->>KC: přihlášení
        FE->>API: POST /auth/sync (Bearer)
    end
    API->>KC: userinfo(token) → sub, email, name
    API->>KC: Admin API: realm role uživatele
    API->>DB: založ / aktualizuj user (email, role, last_synced_at)
    FE->>API: další requesty (Bearer)
    API->>KC: introspect + userinfo
    API->>DB: user podle sub
    opt last_synced_at starší než 5 min
        API->>KC: Admin API: realm role
        API->>DB: role, last_synced_at
    end
```

- Při loginu (`sync_user_from_token`) se role přepíše, pokud ji Admin API vrátí. Přepíše se i `email`, kolize s jiným účtem = 409. `display_name` jen když je prázdné.
- Při běžném requestu (`get_current_user`) se role obnoví nejdřív po 5 minutách (`_ROLE_SYNC_TTL`). Email se tu neaktualizuje.
- Když Admin API selže, `_fetch_roles_from_admin_api` vrátí `None`. Existující uživatel si nechá roli z DB a `last_synced_at` se nezmění, takže se role zkusí načíst hned při dalším requestu. Nový uživatel se založí jako `user` s `last_synced_at = NULL`.
- Když uživatel v DB není, založí se při prvním requestu i bez `/auth/sync`.
- Když e-mail už v DB patří řádku s jiným `sub` (reset realmu, smazání a nová registrace v Keycloaku), `_create_user` vrátí 409. Účet se podle e-mailu nepřebírá, protože e-mail z Keycloaku není ověřený. Propojení se starým řádkem je ruční úprava `sub` v DB.

## AI limit (`ai_budget`)

- Vždy nastaví `usage_context` (user + endpoint), aby se tokeny zapsaly do `ai_usage`.
- Limit je `settings.ai_daily_token_limit` (env `AI_DAILY_TOKEN_LIMIT`). `0` = vypnuto.
- Platí jen pro roli `user` a jen pro jiné metody než GET.
- Součet `input_tokens + output_tokens` za posledních 24 h. Při dosažení limitu 429.

## Oprávnění

| Akce | Kdo |
| --- | --- |
| Získat token, sync | kdokoliv s platnými údaji / tokenem |
| `me`, profil (jméno, AI styl) | přihlášený, jen sám sebe |
| Notifikace a historie e-mailů | přihlášený, jen vlastní |

## Pravidla

- Role se nikdy nečte z JWT. Token slouží jen k identitě (`sub`).
- Neaktivní uživatel (`is_active = False`) dostane 403 na každém endpointu s `CurrentUser` (`get_current_user`). Na veřejných endpointech s `OptionalUser` dostane také 403, pokud pošle token. Login (`/auth/token`, `/auth/sync`) mu vrátí 403 hned (`sync_user_from_token`) a řádek v DB se neaktualizuje.
- `display_name` profilu: 1–255 znaků (`ProfileNameUpdate`), jinak 422.
- AI styl profilu: vstup i výstup je `{kód osy: kód nastavení}`. Validace a uložení v [`users/controllers.py`](../users/README.md), chyba = 400.
- Notifikace: výpis obsahuje jen události, jejichž `roles` obsahuje roli uživatele (`list_preferences`). Povinná notifikace (`locked_for`) je vždy `enabled = True`, `mandatory = True`.
- Notifikace: `update_preferences` povinné a pro roli nerelevantní události tiše přeskočí. Neznámý `event_key` = 422 (enum ve schématu).
- Historie e-mailů: `limit` 1–100 (default 20), `offset` ≥ 0, jinak 422. Vrací `items` a `total`. `label` je název z `EVENT_CATALOG`, jinak samotný klíč (`event_label`).

## Soubory

| Soubor | Co dělá |
| --- | --- |
| `routers.py` | Token, sync, `me`, profil (jméno, AI styl), notifikace a historie e-mailů. |
| `schemas.py` | `UserResponse`, `ProfileNameUpdate`, `NotificationPreferenceItem`, `NotificationPreferencesUpdate`, `EmailLogItem`, `EmailLogPage`. |
| `../../dependencies.py` | `Auth` (Keycloak klient, `get_current_user`, `sync_user_from_token`), mapa rolí, `require_role`, `OptionalUser`, `is_staff`, `ai_budget`, `optional_ai_budget`. |
| `../../authorization.py` | Kontroly vlastnictví zdroje (`validate_owner_or_superadmin` apod.). |
| `../../config.py` | `KeycloakSettings`, `WikiSettings`, `ai_daily_token_limit`. |
| `../../notifications/preferences.py` | `EVENT_CATALOG`, `list_preferences`, `update_preferences`. |
| `../../notifications/email_log.py` | `list_user_email_log`, `event_label`. |

## Pozor na

- Při výpadku Admin API se každý request uživatele s prošlým `last_synced_at` pokusí o Admin API znovu (žádný backoff).
- Klient `app` musí mít zapnuté Service Accounts a role `realm-management`, jinak se role nenačtou a noví uživatelé zůstanou `user` (viz výše).
- Změna role v Keycloaku se projeví až po loginu nebo do 5 minut.
- `POST /auth/token` vrátí token, i když `userinfo` v `sync_user_from_token` selže (vrátí `None`, výsledek se ignoruje). Kolize e-mailu v `_create_user` nebo při přepisu `email` (obojí 409) ale login shodí.
- Přepis `email` při loginu může narazit na `uq_user_email` (jiný řádek se stejným e-mailem). Login pak vrátí 409 „E-mail už patří jinému účtu“, dokud se kolize nevyřeší ručně v DB.
- `ai_budget` kontroluje limit před requestem. Jeden velký request limit přetáhne.
