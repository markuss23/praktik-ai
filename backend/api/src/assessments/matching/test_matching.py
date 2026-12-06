import asyncio

import pytest
from pydantic import ValidationError

from api.src.assessments.matching import Settings, evaluate_answer, initial_state, view

CFG = Settings(
    pairs=[
        {"term": "A", "definition": "a"},
        {"term": "B", "definition": "b"},
    ],
    pass_threshold=0.5,
)


def run(coro):
    return asyncio.run(coro)


def test_full_run():
    state = run(initial_state(None, None, None, CFG))
    assert sorted(state.order) == [0, 1]
    v = view(CFG, state)
    assert v.question == "A" and sorted(v.options) == ["a", "b"]

    out = run(evaluate_answer(None, None, CFG, state, " a "))
    assert out.is_correct and not out.finished and view(CFG, out.state).question == "B"

    out = run(evaluate_answer(None, None, CFG, out.state, "a"))
    assert not out.is_correct and out.finished
    assert out.score == 50.0 and out.is_passed


def test_retry_keeps_term():
    cfg = CFG.model_copy(update={"max_attempts": 2})
    state = run(initial_state(None, None, None, cfg))
    out = run(evaluate_answer(None, None, cfg, state, "b"))
    assert not out.finished and out.state.current == 0 and out.state.attempts_used == 1


def test_invalid_settings():
    with pytest.raises(ValidationError):
        Settings(pairs=[{"term": "A", "definition": "a"}, {"term": "B", "definition": "a"}])
    with pytest.raises(ValidationError):
        Settings(pairs=[{"term": "A", "definition": "a"}])
