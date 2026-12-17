import asyncio
from types import SimpleNamespace

import pytest

from api.src.assessments.open_question_ai import (
    Settings,
    evaluate_answer,
    initial_state,
    view,
)

CFG = Settings(max_attempts=2, pass_threshold=0.6)
CA = SimpleNamespace(course_id=1, module_id=1)
MODULE = "api.src.assessments.open_question_ai.service"


def run(coro):
    return asyncio.run(coro)


@pytest.fixture
def ai(monkeypatch):
    """Mock generátoru otázky a hodnotitele. `scores` = skóre pro každý pokus."""
    scores = []

    class FakeGenerator:
        def __init__(self, *args):
            pass

        async def generate(self):
            return SimpleNamespace(question="Co je prompt?")

    class FakeEvaluator:
        def __init__(self, *args):
            pass

        async def evaluate(self):
            return SimpleNamespace(score=scores.pop(0), ai_response="fb")

    monkeypatch.setattr(f"{MODULE}.OpenQuestionAIGenerator", FakeGenerator)
    monkeypatch.setattr(f"{MODULE}.OpenQuestionAIEvaluator", FakeEvaluator)
    return scores


def test_low_score_retries_then_fails(ai):
    ai.extend([40, 50])
    state = run(initial_state(None, None, CA, CFG))
    assert view(CFG, state).question == "Co je prompt?"

    out = run(evaluate_answer(None, CA, CFG, state, "první"))
    assert not out.finished and out.state.last_answer == "první"

    out = run(evaluate_answer(None, CA, CFG, out.state, "druhá"))
    assert out.finished and not out.is_passed and out.score == 50


def test_score_at_threshold_passes(ai):
    ai.append(60)
    state = run(initial_state(None, None, CA, CFG))
    out = run(evaluate_answer(None, CA, CFG, state, "odpověď"))
    assert out.finished and out.is_passed and out.is_correct and out.feedback == "fb"
