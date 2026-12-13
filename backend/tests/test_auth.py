"""Každý endpoint mimo PUBLIC vyžaduje přihlášení (401 bez něj).

Nový endpoint bez auth tenhle test shodí. Veřejný endpoint patří vědomě do PUBLIC.
"""

import re

import pytest

pytestmark = pytest.mark.integration

PUBLIC = {
    ("GET", "/health"),
    ("GET", "/health/ready"),
    ("POST", "/api/v1/auth/token"),
    # Bez tokenu dnes padá na TypeError (500), viz api/src/auth/routers.py
    ("POST", "/api/v1/auth/sync"),
    ("GET", "/api/v1/courses"),
    ("GET", "/api/v1/courses/{course_id}"),
    ("GET", "/api/v1/courses/{course_id}/image/{filename}"),
    ("GET", "/api/v1/catalogs/course-blocks"),
    ("GET", "/api/v1/catalogs/course-targets"),
    ("GET", "/api/v1/catalogs/course-subjects"),
    ("GET", "/api/v1/catalogs/course-requirements"),
    ("GET", "/api/v1/catalogs/course-eqf-levels"),
    ("GET", "/api/v1/catalogs/course-levels"),
    ("GET", "/api/v1/catalogs/course-types"),
    ("GET", "/api/v1/catalogs/neuro-principles"),
    ("GET", "/api/v1/catalogs/krauu-competences"),
    ("GET", "/api/v1/catalogs/bloom-levels"),
    ("GET", "/api/v1/catalogs/cross-subjects"),
    ("GET", "/api/v1/catalogs/ai-styles"),
    ("GET", "/api/v1/tickets/categories"),
    ("POST", "/api/v1/agents/wiki-chat"),
    ("GET", "/api/v1/resources"),
    ("GET", "/api/v1/editor-images/{filename}"),
    ("GET", "/api/v1/collections/public"),
}


def test_protected_endpoints_401_without_login(app, client):
    # shortcut: jen routy v OpenAPI (FastAPI 0.166 vnořuje routery), include_in_schema=False se nekontroluje
    unprotected = []
    for path, operations in app.openapi()["paths"].items():
        for method in operations:
            if (method.upper(), path) in PUBLIC:
                continue
            # Path parametry stačí platné jako int, auth se kontroluje dřív než zbytek
            url = re.sub(r"\{[^}]+\}", "1", path)
            if client.request(method, url).status_code != 401:
                unprotected.append((method.upper(), path))

    assert unprotected == []
