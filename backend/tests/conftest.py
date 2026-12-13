"""Sdílené fixtures pro API integrační testy.

Testy běží proti samostatné DB `praktikai_test` (každý běh ji vytvoří znovu přes
`init_db` + `seed_db`). Každý test je v transakci, která se na konci vrátí.
Když Postgres není dostupný, integrační testy se přeskočí.

Spojení: `TEST_POSTGRES_HOST` / `TEST_POSTGRES_PORT` (default localhost:5433 = DB
z compose.yml), jméno a heslo z env nebo z kořenového `.env`.
"""

import os
import uuid
from pathlib import Path

import psycopg
import pytest
from dotenv import dotenv_values

TEST_DB = "praktikai_test"

# Env musí být hotové PŘED importem `api`: config bez něj spadne
# a `api.main` při importu volá init_db() a seed_db().
_dotenv = dotenv_values(Path(__file__).resolve().parents[2] / ".env")
for _key in ("POSTGRES__USER", "POSTGRES__PASSWORD"):
    if _key not in os.environ and (_value := _dotenv.get(_key)):
        os.environ[_key] = _value
os.environ.setdefault("POSTGRES__USER", "postgres")
os.environ.setdefault("POSTGRES__PASSWORD", "postgres")
os.environ["POSTGRES__HOST"] = os.environ.get("TEST_POSTGRES_HOST", "localhost")
os.environ["POSTGRES__PORT"] = os.environ.get("TEST_POSTGRES_PORT", "5433")
# Vždy test DB, nikdy vývojová
os.environ["POSTGRES__DB"] = TEST_DB
for _key, _value in {
    "KEYCLOAK__SERVER_URL": "http://keycloak.invalid",
    "KEYCLOAK__REALM_NAME": "test",
    "KEYCLOAK__CLIENT_ID": "test",
    "KEYCLOAK__CLIENT_SECRET": "test",
    # Klienti LLM se tvoří už při importu; testy LLM nevolají (mock)
    "OPENAI_API_KEY": "test",
    "ANTHROPIC_API_KEY": "test",
}.items():
    os.environ.setdefault(_key, _value)


def _recreate_test_db() -> str | None:
    """Zahodí a znovu vytvoří test DB. Vrací důvod, proč to nejde, nebo None."""
    try:
        with psycopg.connect(
            host=os.environ["POSTGRES__HOST"],
            port=os.environ["POSTGRES__PORT"],
            user=os.environ["POSTGRES__USER"],
            password=os.environ["POSTGRES__PASSWORD"],
            dbname="postgres",
            autocommit=True,
            connect_timeout=3,
        ) as conn:
            conn.execute(f'DROP DATABASE IF EXISTS "{TEST_DB}" WITH (FORCE)')
            conn.execute(f'CREATE DATABASE "{TEST_DB}"')
    except psycopg.OperationalError as e:
        return f"Test DB není dostupná ({os.environ['POSTGRES__HOST']}:{os.environ['POSTGRES__PORT']}): {e}"
    return None


@pytest.fixture(scope="session")
def app():
    """FastAPI aplikace nad čerstvou test DB (import api.main = init_db + seed_db)."""
    reason = _recreate_test_db()
    if reason:
        # Na CI (GitHub nastavuje CI=true) chybějící DB shodí běh, ať se testy tiše nepřeskočí
        if os.environ.get("CI"):
            pytest.fail(reason)
        pytest.skip(reason)
    from api.main import app as fastapi_app

    return fastapi_app


@pytest.fixture
def db(app):
    """Session v transakci; commit v kódu jen uvolní savepoint, na konci rollback."""
    from sqlalchemy.orm import Session

    from api.database import engine

    conn = engine.connect()
    trans = conn.begin()
    session = Session(bind=conn, join_transaction_mode="create_savepoint")
    yield session
    session.close()
    trans.rollback()
    conn.close()


@pytest.fixture
def client(app, db):
    """TestClient s test DB. Přihlášení: `client.login_as(user)`, bez něj 401."""
    from fastapi import HTTPException
    from fastapi.testclient import TestClient

    from api.database import get_sql
    from api.dependencies import auth, get_optional_user

    current = {"user": None}

    def _get_sql():
        yield db

    def _get_current_user():
        if current["user"] is None:
            raise HTTPException(status_code=401, detail="Neplatné přihlašovací údaje")
        return current["user"]

    class _Client(TestClient):
        def login_as(self, user) -> None:
            current["user"] = user

    app.dependency_overrides[get_sql] = _get_sql
    app.dependency_overrides[auth.get_current_user] = _get_current_user
    # Veřejné endpointy (detail kurzu, wiki chat): bez login_as anonym
    app.dependency_overrides[get_optional_user] = lambda: current["user"]
    yield _Client(app)
    app.dependency_overrides.clear()


@pytest.fixture
def make_user(db):
    from api import models

    def _make(role: str = "user"):
        sub = str(uuid.uuid4())
        user = models.User(sub=sub, email=f"{sub}@test.invalid", role=role)
        db.add(user)
        db.flush()
        return user

    return _make


@pytest.fixture
def lector(make_user):
    return make_user("lector")


@pytest.fixture
def student(make_user):
    return make_user("user")


@pytest.fixture
def make_course(db, lector):
    """Kurz s povinnými číselníky ze seedu. Default: koncept lektora `lector`."""
    from sqlalchemy import select

    from api import models

    eqf_id = db.scalars(select(models.CourseEqfLevel.eqf_level_id)).first()
    type_id = db.scalars(select(models.CourseType.type_id)).first()

    def _make(owner=None, **fields):
        course = models.Course(
            title=fields.pop("title", f"Kurz {uuid.uuid4().hex[:8]}"),
            owner_id=(owner or lector).user_id,
            course_eqf_level_id=eqf_id,
            course_type_id=type_id,
            **fields,
        )
        db.add(course)
        db.flush()
        return course

    return _make


@pytest.fixture
def module_payload(db):
    """Tělo pro POST /modules s platnými ID číselníků ze seedu."""
    from sqlalchemy import select

    from api import models

    np_id = db.scalars(select(models.NeuroPrinciple.principle_id)).first()
    # Jen kompetence (mají parent_id), oblasti vybrat nejde
    krauu_id = db.scalars(
        select(models.KrauuCompetence.krauu_id).where(
            models.KrauuCompetence.parent_id.is_not(None)
        )
    ).first()
    bloom_id = db.scalars(select(models.BloomLevel.bloom_id)).first()

    def _make(course, **fields):
        return {
            "course_id": course.course_id,
            "title": "Úvod",
            "neuro_principle_ids": [np_id],
            "krauu_competence_ids": [krauu_id],
            "bloom_level_ids": [bloom_id],
        } | fields

    return _make
