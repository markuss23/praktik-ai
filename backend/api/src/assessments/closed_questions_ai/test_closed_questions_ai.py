import asyncio
from types import SimpleNamespace

from api.src.assessments.closed_questions_ai import (
    Settings,
    evaluate_answer,
    initial_state,
    view,
)

QUESTIONS = [
    {"question": "Q1", "options": ["a", "b"], "correct_index": 0},
    {"question": "Q2", "options": ["c", "d"], "correct_index": 1},
]
CFG = Settings(max_attempts=1, pass_threshold=1.0)


def run(coro):
    return asyncio.run(coro)


def start(monkeypatch):
    class FakeGenerator:
        def __init__(self, *args):
            pass

        async def generate(self):
            return QUESTIONS

    monkeypatch.setattr(
        "api.src.assessments.closed_questions_ai.service.ClosedQuestionsAIGenerator",
        FakeGenerator,
    )
    return run(
        initial_state(None, None, SimpleNamespace(course_id=1, module_id=1), CFG)
    )


def test_questions_survive_in_state(monkeypatch):
    state = start(monkeypatch)
    assert view(CFG, state).question == "Q1"

    out = run(evaluate_answer(None, None, CFG, state, "a"))
    # Stav po vyhodnocení musí dál nést otázky ze startu
    assert len(out.state.questions) == 2 and view(CFG, out.state).question == "Q2"


def test_full_run_scores(monkeypatch):
    state = start(monkeypatch)
    state = run(evaluate_answer(None, None, CFG, state, "a")).state
    out = run(evaluate_answer(None, None, CFG, state, "c"))
    assert out.finished and out.score == 50 and not out.is_passed
