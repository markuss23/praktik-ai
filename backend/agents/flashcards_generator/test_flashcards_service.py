"""Generátor kartiček s mockem LLM: regex filtr, soudce a jeho selhání."""

import asyncio
from types import SimpleNamespace

import pytest

from agents.flashcards_generator.schemas import Flashcard, Flashcards, JudgeResult
from agents.flashcards_generator.service import generate_module_flashcards

MODULE = SimpleNamespace(
    module_id=1, title="Modul", course=SimpleNamespace(title="Kurz")
)
GOOD = Flashcard(question="Co je prompt?", answer="Zadání pro model.")
BAD = Flashcard(question="Co je podle autora prompt?", answer="Zadání.")


def run():
    return asyncio.run(generate_module_flashcards(None, MODULE, "obsah"))


def verdict(index, **overrides):
    return {
        "index": index,
        "true_to_source": True,
        "atomic": True,
        "unambiguous": True,
        "context_free": True,
        "concise_answer": True,
        "not_guessable": True,
        "key_idea": True,
        "rewrite": None,
    } | overrides


@pytest.fixture
def outputs(fake_llm):
    return fake_llm("agents.flashcards_generator.service")


def test_all_bad_cards_raise(outputs):
    outputs.append(Flashcards(cards=[BAD]))
    with pytest.raises(ValueError):
        run()


def test_judge_failure_keeps_regex_set(outputs):
    outputs.extend([Flashcards(cards=[GOOD, BAD]), RuntimeError("AI nedostupná")])
    assert run().cards == [GOOD]


def test_judge_rewrites_and_drops(outputs):
    other = Flashcard(question="Co je halucinace?", answer="Nepravdivá odpověď modelu.")
    fixed = Flashcard(question="Co je zadání?", answer="Prompt.")
    outputs.extend(
        [
            Flashcards(cards=[GOOD, other]),
            JudgeResult(
                verdicts=[
                    verdict(1, atomic=False, rewrite=fixed),
                    verdict(2, true_to_source=False),
                ]
            ),
        ]
    )
    assert run().cards == [fixed]


def test_judge_drops_everything_raises(outputs):
    outputs.extend(
        [Flashcards(cards=[GOOD]), JudgeResult(verdicts=[verdict(1, key_idea=False)])]
    )
    with pytest.raises(ValueError):
        run()
