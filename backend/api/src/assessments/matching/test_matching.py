import asyncio
import json

import pytest
from fastapi import HTTPException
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


def answer(*defs):
    return json.dumps(list(defs))


def test_view_shows_all():
    state = run(initial_state(None, None, None, CFG))
    v = view(CFG, state)
    assert v.terms == ["A", "B"] and sorted(v.options) == ["a", "b"]


def test_partial_score():
    cfg = Settings(
        pairs=[
            {"term": "A", "definition": "a"},
            {"term": "B", "definition": "b"},
            {"term": "C", "definition": "c"},
        ],
        pass_threshold=0.3,
    )
    state = run(initial_state(None, None, None, cfg))
    out = run(evaluate_answer(None, None, cfg, state, answer(" a ", "c", "b")))
    assert out.finished and not out.is_correct
    assert out.score == 33.3 and out.is_passed


def test_retry_then_all_correct():
    cfg = CFG.model_copy(update={"max_attempts": 2})
    state = run(initial_state(None, None, None, cfg))
    out = run(evaluate_answer(None, None, cfg, state, answer("b", "a")))
    assert not out.finished and out.state.attempts_used == 1
    out = run(evaluate_answer(None, None, cfg, out.state, answer("a", "b")))
    assert out.finished and out.is_correct and out.score == 100.0


@pytest.mark.parametrize(
    "bad",
    ["nejson", '{"0": "a"}', answer("a"), "[1, 2]", answer("a", "a"), answer("a", "x")],
)
def test_bad_answer(bad):
    state = run(initial_state(None, None, None, CFG))
    with pytest.raises(HTTPException) as e:
        run(evaluate_answer(None, None, CFG, state, bad))
    assert e.value.status_code == 422


def test_invalid_settings():
    with pytest.raises(ValidationError):
        Settings(
            pairs=[{"term": "A", "definition": "a"}, {"term": "B", "definition": "a"}]
        )
    with pytest.raises(ValidationError):
        Settings(pairs=[{"term": "A", "definition": "a"}])
