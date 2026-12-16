"""API testy AI endpointů s mockem LLM (žádné skutečné volání AI)."""

import uuid

import pytest
from sqlalchemy import delete

from agents.flashcards_generator.schemas import Flashcard, Flashcards
from agents.mindmap_generator.schemas import MindMap
from api import models
from api.enums import Status

pytestmark = pytest.mark.integration

URL = "/api/v1/agents"


@pytest.fixture
def module(db, make_course):
    """Modul s obsahem v konceptu lektora."""
    module = models.Module(course_id=make_course().course_id, title="Modul")
    db.add(module)
    db.flush()
    db.add(
        models.LearnBlock(
            module_id=module.module_id, title="Příručka", content="Obsah modulu."
        )
    )
    db.flush()
    db.refresh(module)
    return module


def fake(result):
    async def _generate(db, module, content):
        if isinstance(result, Exception):
            raise result
        return result

    return _generate


CARDS = Flashcards(
    cards=[Flashcard(question="Co je prompt?", answer="Zadání pro model.")]
)
MINDMAP = MindMap.model_validate(
    {"root": "Modul", "branches": [{"label": "Prompt", "children": ["zadání"]}]}
)


@pytest.mark.parametrize(
    ("endpoint", "target", "result", "column"),
    [
        (
            "generate-module-flashcards",
            "generate_module_flashcards",
            CARDS,
            "flashcards",
        ),
        ("generate-module-mindmap", "generate_module_mindmap", MINDMAP, "mindmap"),
    ],
)
def test_generate_saves_result(
    client, db, lector, module, monkeypatch, endpoint, target, result, column
):
    monkeypatch.setattr(f"api.src.agents.routers.{target}", fake(result))
    client.login_as(lector)

    r = client.post(f"{URL}/{endpoint}", params={"module_id": module.module_id})

    assert r.status_code == 200, r.text
    db.refresh(module)
    assert getattr(module, column) == result.model_dump()


@pytest.mark.parametrize(
    ("endpoint", "target"),
    [
        ("generate-module-flashcards", "generate_module_flashcards"),
        ("generate-module-mindmap", "generate_module_mindmap"),
    ],
)
def test_generate_ai_error_502(client, lector, module, monkeypatch, endpoint, target):
    monkeypatch.setattr(f"api.src.agents.routers.{target}", fake(ValueError("prázdné")))
    client.login_as(lector)

    assert (
        client.post(
            f"{URL}/{endpoint}", params={"module_id": module.module_id}
        ).status_code
        == 502
    )


@pytest.mark.parametrize(
    "endpoint", ["generate-module-flashcards", "generate-module-mindmap"]
)
def test_generate_without_content_400(client, db, lector, make_course, endpoint):
    empty = models.Module(course_id=make_course().course_id, title="Prázdný")
    db.add(empty)
    db.flush()
    client.login_as(lector)

    assert (
        client.post(
            f"{URL}/{endpoint}", params={"module_id": empty.module_id}
        ).status_code
        == 400
    )


def test_generate_foreign_module_403(client, make_user, module):
    client.login_as(make_user("lector"))

    r = client.post(
        f"{URL}/generate-module-flashcards", params={"module_id": module.module_id}
    )

    assert r.status_code == 403


@pytest.mark.parametrize("status", [Status.draft, Status.failed])
def test_generate_course_from_draft_or_failed(
    client, lector, make_course, monkeypatch, status
):
    # try_start = False: běh "už jede", endpoint žádný background task nespustí
    monkeypatch.setattr("api.src.agents.routers.try_start", lambda *a, **k: False)
    course = make_course(status=status)
    client.login_as(lector)

    r = client.post(f"{URL}/generate-course", params={"course_id": course.course_id})

    assert r.status_code == 200, r.text
    assert r.json()["title"] == course.title


@pytest.mark.parametrize("status", [Status.generated, Status.edited, Status.in_review])
def test_generate_course_other_status_400(client, lector, make_course, status):
    course = make_course(status=status)
    client.login_as(lector)

    assert (
        client.post(
            f"{URL}/generate-course", params={"course_id": course.course_id}
        ).status_code
        == 400
    )


def test_try_start_blocks_second_run(app):
    from api.database import engine
    from api.models import GenerationProgress
    from api.src.agents.progress import try_start

    # try_start commituje mimo transakci testu, klíč je unikátní a na konci se smaže
    key = f"test:{uuid.uuid4()}"
    try:
        assert try_start(key, total=1) is True
        assert try_start(key, total=1) is False
    finally:
        with engine.begin() as conn:
            conn.execute(
                delete(GenerationProgress).where(GenerationProgress.key == key)
            )
