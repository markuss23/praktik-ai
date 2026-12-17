"""API testy průchodu testem (formát closed_questions, bez AI): session, skóre, gate zápisu."""

import pytest

from api import models
from api.enums import AssessmentContext, Status

pytestmark = pytest.mark.integration

QUESTIONS = [
    {"question": "2 + 2?", "options": ["3", "4"], "correct_index": 1},
    {"question": "Hlavní město ČR?", "options": ["Praha", "Brno"], "correct_index": 0},
]


@pytest.fixture
def practice(db, make_course):
    """Publikovaný kurz s modulem a procvičováním closed_questions (1 pokus, práh 100 %)."""
    course = make_course(status=Status.approved, is_published=True)
    module = models.Module(course_id=course.course_id, title="Modul")
    db.add(module)
    db.flush()
    db.add(
        models.CourseAssessment(
            course_id=course.course_id,
            module_id=module.module_id,
            assessment_type_code="closed_questions",
            context=AssessmentContext.practice,
            settings={"questions": QUESTIONS, "max_attempts": 1, "pass_threshold": 1.0},
        )
    )
    db.flush()
    return course, module


@pytest.fixture
def enrolled(db, student, practice):
    course, _ = practice
    db.add(models.Enrollment(user_id=student.user_id, course_id=course.course_id))
    db.flush()
    return student


def start(client, practice):
    course, module = practice
    return client.post(
        f"/api/v1/courses/{course.course_id}/assessments/sessions",
        params={"context": "practice", "module_id": module.module_id},
    )


def answer(client, session_id, text):
    return client.post(
        f"/api/v1/assessments/sessions/{session_id}/answer", params={"answer": text}
    )


def test_start_without_enrollment_403(client, student, practice):
    client.login_as(student)

    assert start(client, practice).status_code == 403


def test_start_returns_first_question(client, enrolled, practice):
    client.login_as(enrolled)

    r = start(client, practice)

    assert r.status_code == 201, r.text
    assert r.json()["question"] == "2 + 2?"
    assert r.json()["options"] == ["3", "4"]
    # Druhý start vrátí rozjetou session
    assert start(client, practice).json()["session_id"] == r.json()["session_id"]


def test_all_correct_passes_with_100(client, enrolled, practice):
    client.login_as(enrolled)
    session_id = start(client, practice).json()["session_id"]

    first = answer(client, session_id, "4").json()
    assert first["is_correct"] is True and first["finished"] is False
    assert first["question"] == "Hlavní město ČR?"

    last = answer(client, session_id, "Praha").json()
    assert last["finished"] is True
    assert last["score"] == 100
    assert last["is_passed"] is True

    # Dokončenou session nejde dál odpovídat
    assert answer(client, session_id, "Praha").status_code == 409


def test_one_wrong_fails_with_50(client, enrolled, practice):
    client.login_as(enrolled)
    session_id = start(client, practice).json()["session_id"]

    answer(client, session_id, "3")
    last = answer(client, session_id, "Praha").json()

    assert last["score"] == 50
    assert last["is_passed"] is False


def test_foreign_session_404(client, enrolled, make_user, practice):
    client.login_as(enrolled)
    session_id = start(client, practice).json()["session_id"]

    client.login_as(make_user("user"))
    assert answer(client, session_id, "4").status_code == 404


def test_abandon_then_new_session(client, enrolled, practice):
    client.login_as(enrolled)
    session_id = start(client, practice).json()["session_id"]

    assert (
        client.post(f"/api/v1/assessments/sessions/{session_id}/abandon").status_code
        == 204
    )
    assert start(client, practice).json()["session_id"] != session_id
