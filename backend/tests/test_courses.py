"""API testy kurzů: přechody stavů, editovatelnost, role vlastník / garant / superadmin."""

import pytest
from sqlalchemy import select

from api import models
from api.enums import Status

pytestmark = pytest.mark.integration

URL = "/api/v1/courses"


@pytest.fixture(autouse=True)
def _no_background_work(monkeypatch):
    """Notifikace a embeddingy po změně stavu by volaly e-mail a LLM."""
    monkeypatch.setattr(
        "api.src.courses.controllers.update.notify_course_event", lambda *a: None
    )
    monkeypatch.setattr("api.src.courses.routers._generate_embeddings", lambda *a: None)


@pytest.fixture
def guarantor(make_user):
    return make_user("guarantor")


@pytest.fixture
def superadmin(make_user):
    return make_user("superadmin")


@pytest.fixture
def course_payload(db):
    """Tělo pro PUT /courses/{id} s platnými ID číselníků ze seedu."""

    def _make(course, **fields):
        krauu_id = db.scalars(
            select(models.KrauuCompetence.krauu_id).where(
                models.KrauuCompetence.parent_id.is_not(None)
            )
        ).first()
        return {
            "title": course.title,
            "course_eqf_level_id": course.course_eqf_level_id,
            "course_type_id": course.course_type_id,
            "krauu_competence_ids": [krauu_id],
            "bloom_level_ids": [db.scalars(select(models.BloomLevel.bloom_id)).first()],
        } | fields

    return _make


def set_status(client, course, status):
    return client.put(f"{URL}/{course.course_id}/status", params={"status": status})


def test_owner_edit_moves_draft_to_edited(client, lector, make_course, course_payload):
    course = make_course()
    client.login_as(lector)

    r = client.put(f"{URL}/{course.course_id}", json=course_payload(course))

    assert r.status_code == 200, r.text
    assert r.json()["status"] == Status.edited


@pytest.mark.parametrize("status", [Status.in_review, Status.approved, Status.archived])
def test_edit_not_editable_course_400(
    client, lector, make_course, course_payload, status
):
    course = make_course(status=status)
    client.login_as(lector)

    assert (
        client.put(f"{URL}/{course.course_id}", json=course_payload(course)).status_code
        == 400
    )


@pytest.mark.parametrize("role", ["lector", "guarantor"])
def test_foreign_user_cannot_edit_403(
    client, make_user, make_course, course_payload, role
):
    course = make_course()
    client.login_as(make_user(role))

    assert (
        client.put(f"{URL}/{course.course_id}", json=course_payload(course)).status_code
        == 403
    )


def test_in_review_needs_module_400(client, lector, make_course):
    course = make_course()
    client.login_as(lector)

    assert set_status(client, course, Status.in_review).status_code == 400


def test_review_flow(client, lector, guarantor, make_course, module_payload):
    """Lektor odešle ke schválení, garant schválí, lektor publikuje."""
    course = make_course()
    client.login_as(lector)
    assert (
        client.post("/api/v1/modules", json=module_payload(course)).status_code == 200
    )
    assert set_status(client, course, Status.in_review).status_code == 200
    # Vlastník (lektor) si kurz schválit nesmí
    assert set_status(client, course, Status.approved).status_code == 403

    client.login_as(guarantor)
    r = set_status(client, course, Status.approved)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == Status.approved

    client.login_as(lector)
    r = client.put(f"{URL}/{course.course_id}/published", params={"is_published": True})
    assert r.status_code == 200, r.text
    assert r.json()["is_published"] is True


def test_guarantor_cannot_submit_foreign_course_403(
    client, guarantor, make_course, module_payload, lector
):
    course = make_course()
    client.login_as(lector)
    assert (
        client.post("/api/v1/modules", json=module_payload(course)).status_code == 200
    )

    client.login_as(guarantor)
    assert set_status(client, course, Status.in_review).status_code == 403


def test_invalid_transition_400(client, lector, make_course):
    course = make_course()
    client.login_as(lector)

    assert set_status(client, course, Status.approved).status_code == 400


def test_revert_approved_only_superadmin(client, guarantor, superadmin, make_course):
    course = make_course(status=Status.approved, is_published=True)

    client.login_as(guarantor)
    assert set_status(client, course, Status.edited).status_code == 403

    client.login_as(superadmin)
    r = set_status(client, course, Status.edited)
    assert r.status_code == 200, r.text
    assert r.json()["status"] == Status.edited
    assert r.json()["is_published"] is False


def test_publish_only_approved_or_archived_400(client, lector, make_course):
    course = make_course()
    client.login_as(lector)

    r = client.put(f"{URL}/{course.course_id}/published", params={"is_published": True})

    assert r.status_code == 400


def test_export(client, db, lector, guarantor, make_user, make_course):
    """Export struktury: moduly, příručka, testy v pořadí kroků a rozložené otázky;
    garant smí, cizí lektor ne."""
    from io import BytesIO

    import openpyxl

    from api.enums import AssessmentContext

    course = make_course(description="Anotace kurzu")
    module = models.Module(course_id=course.course_id, title="Modul A")
    db.add(module)
    db.flush()
    db.add(
        models.LearnBlock(
            module_id=module.module_id,
            title="Příručka",
            content="<h2>Nadpis</h2><p>Odstavec &amp; text</p>",
        )
    )
    db.add_all(
        [
            models.CourseAssessment(
                course_id=course.course_id,
                module_id=module.module_id,
                assessment_type_code="closed_questions",
                context=AssessmentContext.assessment,
                settings={
                    "questions": [
                        {
                            "question": "2 + 2?",
                            "options": ["3", "4"],
                            "correct_index": 1,
                        }
                    ],
                    "max_attempts": 1,
                    "pass_threshold": 1.0,
                },
            ),
            models.CourseAssessment(
                course_id=course.course_id,
                module_id=module.module_id,
                assessment_type_code="matching",
                context=AssessmentContext.practice,
                settings={"pairs": [{"term": "LLM", "definition": "Jazykový model"}]},
            ),
            models.CourseAssessment(
                course_id=course.course_id,
                assessment_type_code="closed_questions_ai",
                context=AssessmentContext.course_final,
                settings={"question_count": 5},
            ),
        ]
    )
    db.flush()

    url = f"{URL}/{course.course_id}/export"
    client.login_as(lector)
    r = client.get(url)
    assert r.status_code == 200, r.text
    assert "attachment" in r.headers["content-disposition"]

    wb = openpyxl.load_workbook(BytesIO(r.content))
    assert wb.sheetnames == [
        "Kurz",
        "Moduly",
        "Modul A",
        "Kartičky",
        "Zdroje",
    ]
    kurz = list(wb["Kurz"].iter_rows(min_row=2, values_only=True))
    assert ("Popis", "Anotace kurzu") in kurz
    assert ("Počet modulů", 1) in kurz
    # Závěrečný test kurzu je na listu Kurz
    assert (
        "Závěrečný test kurzu",
        "closed_questions_ai – Uzavřené otázky generované AI",
    ) in kurz
    assert ("Další parametry", '{"question_count": 5}') in kurz
    assert wb["Moduly"]["B2"].value == "Modul A"
    # Přehled testování modulu po krocích
    moduly = list(wb["Moduly"].iter_rows(values_only=True))
    steps = dict(zip(moduly[0][-3:], moduly[1][-3:], strict=True))
    assert steps == {
        "Vstupní test": None,
        "Procvičování": "matching – Přiřazování",
        "Test modulu": "closed_questions – Uzavřené otázky",
    }

    # List modulu jako u studenta: příručka (HTML → text po odstavcích)
    # → procvičování → test modulu, u testů otázky
    modul = [r for r in wb["Modul A"].iter_rows(min_row=2, values_only=True) if any(r)]
    start = modul.index(("Příručka", "Příručka"))
    rows = [
        (k, v) for k, v in modul[start:] if k not in ("ID testu", "Zapnutý", "Povinný")
    ]
    assert rows == [
        ("Příručka", "Příručka"),
        (None, "Nadpis"),
        (None, "Odstavec & text"),
        ("Procvičování", "matching – Přiřazování"),
        ("Otázka 1", "LLM"),
        ("Správná odpověď", "Jazykový model"),
        ("Test modulu", "closed_questions – Uzavřené otázky"),
        ("Práh úspěchu", 1),
        ("Max. pokusů", 1),
        ("Otázka 1", "2 + 2?"),
        ("Možnosti", "3\n4"),
        ("Správná odpověď", "4"),
    ]

    client.login_as(guarantor)
    assert client.get(url).status_code == 200

    client.login_as(make_user("lector"))
    assert client.get(url).status_code == 403
