"""Průběh přiřazování pojmů k definicím — celá sada najednou."""

import json
import random

from fastapi import HTTPException
from sqlalchemy.orm import Session

from api.src.assessments.matching.schemas import (
    MatchingSettings,
    MatchingState,
    MatchingView,
)
from api.src.assessments.outcome import AnswerOutcome

INSTRUCTION = "Přiřaď ke každému pojmu správnou definici."


async def initial_state(
    db: Session, user, course_assessment, cfg: MatchingSettings
) -> MatchingState:
    if not cfg.pairs:
        raise HTTPException(status_code=422, detail="Test zatím nemá žádné páry.")
    return MatchingState(order=random.sample(range(len(cfg.pairs)), len(cfg.pairs)))


def view(cfg: MatchingSettings, state: MatchingState) -> MatchingView:
    return MatchingView(
        question=INSTRUCTION,
        terms=[p.term for p in cfg.pairs],
        options=[cfg.pairs[i].definition for i in state.order],
    )


def _parse_answer(answer: str, definitions: list[str]) -> list[str]:
    """Odpověď = JSON pole textů definic, i-tá položka patří k i-tému pojmu.

    Každá definice musí být použitá právě jednou (odpověď je permutace definic).
    """
    count = len(definitions)
    try:
        chosen = json.loads(answer)
    except json.JSONDecodeError:
        chosen = None
    if (
        not isinstance(chosen, list)
        or len(chosen) != count
        or not all(isinstance(c, str) for c in chosen)
    ):
        raise HTTPException(
            status_code=422,
            detail=f"Odpověď musí být JSON pole {count} textů definic (pořadí podle pojmů).",
        )
    if sorted(c.strip() for c in chosen) != sorted(d.strip() for d in definitions):
        raise HTTPException(
            status_code=422,
            detail="Každou definici je potřeba použít právě jednou.",
        )
    return chosen


async def evaluate_answer(
    db: Session,
    course_assessment,
    cfg: MatchingSettings,
    state: MatchingState,
    answer: str,
) -> AnswerOutcome:
    chosen = _parse_answer(answer, [p.definition for p in cfg.pairs])
    correct_count = sum(
        c.strip() == p.definition.strip()
        for c, p in zip(chosen, cfg.pairs, strict=True)
    )
    is_correct = correct_count == len(cfg.pairs)
    new_state = state.model_copy(
        update={
            "attempts_used": state.attempts_used + 1,
            "correct_count": correct_count,
        }
    )

    # Ne vše správně a zbývají pokusy — stejná sada znovu
    if not is_correct and new_state.attempts_used < cfg.max_attempts:
        return AnswerOutcome(state=new_state, is_correct=False, finished=False)

    score_ratio = correct_count / len(cfg.pairs)
    return AnswerOutcome(
        state=new_state,
        is_correct=is_correct,
        finished=True,
        score=round(score_ratio * 100, 1),
        is_passed=score_ratio >= cfg.pass_threshold,
    )
