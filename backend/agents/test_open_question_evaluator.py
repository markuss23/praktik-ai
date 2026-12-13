import asyncio

from agents.open_question_evaluator import (
    OpenQuestionEvaluation,
    evaluate_open_question,
)


def evaluate(**kwargs):
    return asyncio.run(
        evaluate_open_question(
            None,
            question="Q",
            example_answer=None,
            keywords=[],
            user_input="A",
            **kwargs,
        )
    )


def test_uses_db_prompt_by_default(fake_llm):
    outputs = fake_llm("agents.open_question_evaluator")
    outputs.append(OpenQuestionEvaluation(is_correct=True, feedback="ok"))

    assert evaluate().is_correct
    system, human = outputs.messages[0]
    assert system.content == "DB prompt"
    assert (
        "VZOROVÁ ODPOVĚĎ:\n-" in human.content and "KLÍČOVÉ BODY:\n-" in human.content
    )


def test_prompt_override(fake_llm):
    outputs = fake_llm("agents.open_question_evaluator")
    outputs.append(OpenQuestionEvaluation(is_correct=False, feedback="ne"))

    evaluate(prompt="vlastní")
    assert outputs.messages[0][0].content == "vlastní"
