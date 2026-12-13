"""socratic_dialog (start bez AI) + sdílený průběh socratic_dialog_ai s mockem AI."""

import asyncio
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from api.src.assessments.socratic_dialog import (
    Settings,
    evaluate_answer,
    initial_state,
    view,
)

# Defaulty: min_turns 3, max_turns 5, start_elo 1000, pass_elo 1100, max_step 50, elo 800–1200
CFG = Settings(topic="Téma", first_question="První otázka?")


def run(coro):
    return asyncio.run(coro)


@pytest.fixture
def ai(monkeypatch):
    """Mock AI tazatele a shrnutí. `steps` = (delta, otázka | None) pro každý tah."""
    steps = []

    class FakeAsker:
        def __init__(self, *args):
            pass

        async def ask(self, **kwargs):
            delta, question = steps.pop(0)
            return SimpleNamespace(delta=delta, question=question)

    async def fake_summary(*args):
        return "shrnutí"

    module = "api.src.assessments.socratic_dialog_ai.service"
    monkeypatch.setattr(f"{module}.SocraticDialogAsker", FakeAsker)
    monkeypatch.setattr(f"{module}.summarize", fake_summary)
    return steps


def play(state, n):
    for _ in range(n):
        out = run(
            evaluate_answer(
                None, SimpleNamespace(course_id=1, module_id=1), CFG, state, "odpověď"
            )
        )
        state = out.state
    return out


def test_empty_topic_422():
    with pytest.raises(HTTPException) as e:
        run(initial_state(None, None, None, Settings(topic=" ", first_question="?")))
    assert e.value.status_code == 422


def test_start_shows_first_question():
    state = run(initial_state(None, None, None, CFG))
    assert view(CFG, state).question == "První otázka?" and state.elo == 1000


def test_delta_is_clamped_to_max_step(ai):
    ai.append((500, "Další?"))
    out = play(run(initial_state(None, None, None, CFG)), 1)
    assert out.state.elo == 1050 and not out.finished
    assert view(CFG, out.state).question == "Další?"


def test_early_end_not_allowed_falls_back_to_question(ai):
    ai.append((0, None))
    out = play(run(initial_state(None, None, None, CFG)), 1)
    assert not out.finished
    assert view(CFG, out.state).question == "Můžete svou myšlenku rozvést víc?"


def test_end_after_min_turns_passes(ai):
    ai.extend([(50, "?"), (50, "?"), (50, None)])
    out = play(run(initial_state(None, None, None, CFG)), 3)
    assert out.finished and out.is_passed and out.feedback == "shrnutí"
    assert out.score == 87.5  # (1150 - 800) / (1200 - 800)


def test_max_turns_forces_end_and_fail(ai):
    ai.extend([(-50, "?")] * 5)
    out = play(run(initial_state(None, None, None, CFG)), 5)
    assert out.finished and not out.is_passed and out.state.elo == 800
