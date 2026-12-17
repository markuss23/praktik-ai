"""API testy zápisů: zápis, odchod, viditelnost kurzu po odchodu."""

import pytest

from api.enums import Status

pytestmark = pytest.mark.integration

URL = "/api/v1/enrollments"


@pytest.fixture
def open_course(make_course):
    return make_course(status=Status.approved, is_published=True)


def enroll(client, user, course):
    return client.post(
        URL, json={"user_id": user.user_id, "course_id": course.course_id}
    )


def test_student_enrolls_self(client, student, open_course):
    client.login_as(student)

    r = enroll(client, student, open_course)

    assert r.status_code == 200, r.text
    assert r.json()["left_at"] is None
    assert [e["course_id"] for e in client.get(f"{URL}/my").json()] == [
        open_course.course_id
    ]


def test_enroll_twice_409(client, student, open_course):
    client.login_as(student)
    assert enroll(client, student, open_course).status_code == 200

    assert enroll(client, student, open_course).status_code == 409


def test_student_cannot_enroll_other_403(client, student, make_user, open_course):
    client.login_as(student)

    assert enroll(client, make_user("user"), open_course).status_code == 403


def test_enroll_unpublished_course_400(client, student, make_course):
    course = make_course(status=Status.approved, is_published=False)
    client.login_as(student)

    assert enroll(client, student, course).status_code == 400


def test_leave_and_rejoin(client, student, open_course):
    client.login_as(student)
    enrollment_id = enroll(client, student, open_course).json()["enrollment_id"]

    assert client.delete(f"{URL}/{enrollment_id}/leave").status_code == 204
    assert client.delete(f"{URL}/{enrollment_id}/leave").status_code == 400
    assert client.get(f"{URL}/my").json() == []

    # Obnova odepsaného zápisu = stejný řádek
    r = enroll(client, student, open_course)
    assert r.status_code == 200, r.text
    assert r.json()["enrollment_id"] == enrollment_id


def test_cannot_leave_foreign_enrollment_403(client, student, make_user, open_course):
    client.login_as(student)
    enrollment_id = enroll(client, student, open_course).json()["enrollment_id"]

    client.login_as(make_user("user"))
    assert client.delete(f"{URL}/{enrollment_id}/leave").status_code == 403


def test_unpublished_course_visible_only_while_enrolled(
    client, db, student, open_course
):
    client.login_as(student)
    enrollment_id = enroll(client, student, open_course).json()["enrollment_id"]
    open_course.is_published = False
    db.flush()
    detail = f"/api/v1/courses/{open_course.course_id}"

    assert client.get(detail).status_code == 200

    client.delete(f"{URL}/{enrollment_id}/leave")
    assert client.get(detail).status_code == 404
