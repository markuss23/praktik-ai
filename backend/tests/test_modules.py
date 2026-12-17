"""API testy modulů: oprávnění, editovatelnost kurzu, viditelnost pro studenta."""

import pytest

from api.enums import Status

pytestmark = pytest.mark.integration

URL = "/api/v1/modules"


def test_without_login_401(client):
    assert client.get(URL).status_code == 401


def test_lector_creates_module_in_own_draft(client, lector, make_course, module_payload):
    course = make_course()
    client.login_as(lector)

    r = client.post(URL, json=module_payload(course, title="Úvod"))

    assert r.status_code == 200, r.text
    body = r.json()
    assert body["course_id"] == course.course_id
    assert body["title"] == "Úvod"
    assert body["mindmap"] is None and body["flashcards"] is None


def test_duplicate_title_400(client, lector, make_course, module_payload):
    course = make_course()
    client.login_as(lector)
    assert client.post(URL, json=module_payload(course)).status_code == 200

    r = client.post(URL, json=module_payload(course))

    assert r.status_code == 400


def test_foreign_lector_403(client, make_user, make_course, module_payload):
    course = make_course()
    client.login_as(make_user("lector"))

    assert client.post(URL, json=module_payload(course)).status_code == 403


def test_student_cannot_create_403(client, student, make_course, module_payload):
    course = make_course()
    client.login_as(student)

    assert client.post(URL, json=module_payload(course)).status_code == 403


@pytest.mark.parametrize("status", [Status.in_review, Status.approved, Status.archived])
def test_not_editable_course_400(client, lector, make_course, module_payload, status):
    course = make_course(status=status)
    client.login_as(lector)

    assert client.post(URL, json=module_payload(course)).status_code == 400


def test_student_sees_module_only_in_published_course(
    client, lector, student, make_course, module_payload
):
    draft = make_course()
    published = make_course(is_published=True)
    client.login_as(lector)
    hidden = client.post(URL, json=module_payload(draft)).json()
    visible = client.post(URL, json=module_payload(published)).json()

    client.login_as(student)

    assert client.get(f"{URL}/{hidden['module_id']}").status_code == 404
    assert client.get(f"{URL}/{visible['module_id']}").status_code == 200
    listed = {m["module_id"] for m in client.get(URL).json()}
    assert visible["module_id"] in listed and hidden["module_id"] not in listed
    assert client.get(URL, params={"course_id": draft.course_id}).status_code == 404


def test_delete_is_soft_and_hides_module(client, lector, make_course, module_payload):
    course = make_course()
    client.login_as(lector)
    module_id = client.post(URL, json=module_payload(course)).json()["module_id"]

    assert client.delete(f"{URL}/{module_id}").status_code == 204

    active = {m["module_id"] for m in client.get(URL, params={"course_id": course.course_id}).json()}
    assert module_id not in active
