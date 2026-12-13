import asyncio

import pytest
from fastapi import HTTPException

from api.src.assessments.closed_questions import (
    Settings,
    evaluate_answer,
    initial_state,
    view,
)

CFG = Settings(
    questions=[
        {"question": "Q1", "options": ["a", "b"], "correct_index": 0},
        {"question": "Q2", "options": ["c", "d"], "correct_index": 1},
    ],
    max_attempts=2,
    pass_threshold=0.5,
)


def run(coro):
    return asyncio.run(coro)


def test_no_questions_422():
    with pytest.raises(HTTPException) as e:
        run(initial_state(None, None, None, Settings()))
    assert e.value.status_code == 422


def test_view_hides_correct_answer():
    state = run(initial_state(None, None, None, CFG))
    assert view(CFG, state).model_dump() == {"question": "Q1", "options": ["a", "b"]}


def test_wrong_then_retry_same_question():
    state = run(initial_state(None, None, None, CFG))
    out = run(evaluate_answer(None, None, CFG, state, "b"))
    assert not out.is_correct and not out.finished
    assert out.state.current == 0 and out.state.attempts_used == 1


def test_attempts_exhausted_moves_on():
    state = run(initial_state(None, None, None, CFG))
    state = run(evaluate_answer(None, None, CFG, state, "b")).state
    out = run(evaluate_answer(None, None, CFG, state, "b"))
    assert out.state.current == 1 and out.state.correct_count == 0


def test_answer_is_trimmed_and_scored():
    state = run(initial_state(None, None, None, CFG))
    state = run(evaluate_answer(None, None, CFG, state, " a ")).state
    out = run(evaluate_answer(None, None, CFG, state, "d"))
    assert out.finished and out.score == 100 and out.is_passed
