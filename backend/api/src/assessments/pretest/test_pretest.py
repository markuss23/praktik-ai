import asyncio
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from api.src.assessments.pretest import (
    Settings,
    TYPED_ANSWER,
    evaluate_answer,
    initial_state,
    view,
)

CFG = Settings(
    closed=[
        {"question": "C1", "options": ["a", "b"], "correct_index": 0},
        {"question": "C2", "options": ["c", "d"], "correct_index": 1},
    ],
    open={"question": "O", "example_answer": "vzor", "keywords": ["k"]},
)


def run(coro):
    return asyncio.run(coro)


@pytest.fixture
def evaluator(monkeypatch):
    """Mock LLM hodnocení otevřené otázky; vrací předem dané verdikty."""
    verdicts = []

    async def fake(db, **kwargs):
        return SimpleNamespace(is_correct=verdicts.pop(0), feedback="fb")

    monkeypatch.setattr(
        "api.src.assessments.pretest.service.evaluate_open_question", fake
    )
    return verdicts


def answer_closed(state):
    state = run(evaluate_answer(None, None, CFG, state, "0")).state
    return run(evaluate_answer(None, None, CFG, state, "1")).state


@pytest.mark.parametrize("bad", ["x", "5", "-1"])
def test_invalid_closed_answer_422(bad):
    state = run(initial_state(None, None, None, CFG))
    with pytest.raises(HTTPException) as e:
        run(evaluate_answer(None, None, CFG, state, bad))
    assert e.value.status_code == 422


def test_only_open_question_is_typed():
    state = run(initial_state(None, None, None, CFG))
    assert view(CFG, state).options == ["a", "b"] and not TYPED_ANSWER(state)
    state = answer_closed(state)
    assert view(CFG, state).options is None and TYPED_ANSWER(state)


def test_all_correct_passes(evaluator):
    evaluator.append(True)
    state = answer_closed(run(initial_state(None, None, None, CFG)))
    out = run(evaluate_answer(None, None, CFG, state, "odpověď"))
    assert out.finished and out.is_passed and out.score == 100 and out.feedback == "fb"


def test_open_wrong_keeps_last_answer_then_fails(evaluator):
    evaluator.extend([False, False, False])
    state = answer_closed(run(initial_state(None, None, None, CFG)))
    out = run(evaluate_answer(None, None, CFG, state, "první"))
    assert not out.finished and out.state.last_answer == "první"
    out = run(evaluate_answer(None, None, CFG, out.state, "druhá"))
    out = run(evaluate_answer(None, None, CFG, out.state, "třetí"))
    assert out.finished and not out.is_passed and out.score == 66.7
