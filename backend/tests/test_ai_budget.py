"""API testy AI rozpočtu: denní limit role user (ai_budget) a limit anonymních dotazů wiki chatu."""

import pytest

from api import models
from api.config import settings
from api.dependencies import _hash_ip

pytestmark = pytest.mark.integration

# Bez těla = 422 až po dependencies, takže 422 znamená "rozpočet pustil dál"
CHAT = "/api/v1/agents/learn-blocks-chat"
WIKI = "/api/v1/agents/wiki-chat"


def spend(db, tokens, user=None, endpoint=None, ip_hash=None):
    db.add(
        models.AiUsage(
            user_id=user.user_id if user else None,
            endpoint=endpoint,
            ip_hash=ip_hash,
            model="test",
            input_tokens=tokens,
            output_tokens=0,
        )
    )
    db.flush()


@pytest.fixture
def daily_limit(monkeypatch):
    monkeypatch.setattr(settings, "ai_daily_token_limit", 100)


def test_user_under_limit_passes(client, db, student, daily_limit):
    spend(db, 99, student)
    client.login_as(student)

    assert client.post(CHAT).status_code == 422


def test_user_over_limit_429(client, db, student, daily_limit):
    spend(db, 100, student)
    client.login_as(student)

    assert client.post(CHAT).status_code == 429


def test_lector_has_no_limit(client, db, lector, daily_limit):
    spend(db, 1000, lector)
    client.login_as(lector)

    assert client.post(CHAT).status_code == 422


def test_anonymous_wiki_question_limit(client, db, monkeypatch):
    monkeypatch.setattr(settings.wiki, "anon_question_limit", 3)
    # TestClient posílá request z IP "testclient"
    ip_hash = _hash_ip("testclient")
    for _ in range(settings.wiki.anon_question_limit - 1):
        spend(db, 10, endpoint=WIKI, ip_hash=ip_hash)
    assert client.post(WIKI).status_code == 422

    spend(db, 10, endpoint=WIKI, ip_hash=ip_hash)
    assert client.post(WIKI).status_code == 429
