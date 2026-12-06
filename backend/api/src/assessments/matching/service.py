"""Průběh přiřazování pojmů k definicím."""

import random

from fastapi import HTTPException
from sqlalchemy.orm import Session

from api.src.assessments.matching.schemas import (
    MatchingSettings,
    MatchingState,
    MatchingView,
)
from api.src.assessments.outcome import AnswerOutcome


async def initial_state(
    db: Session, user, course_assessment, cfg: MatchingSettings
) -> MatchingState:
    if not cfg.pairs:
        raise HTTPException(status_code=422, detail="Test zatím nemá žádné páry.")
    return MatchingState(order=random.sample(range(len(cfg.pairs)), len(cfg.pairs)))


def view(cfg: MatchingSettings, state: MatchingState) -> MatchingView:
    return MatchingView(
        question=cfg.pairs[state.current].term,
        options=[cfg.pairs[i].definition for i in state.order],
    )


async def evaluate_answer(
    db: Session,
    course_assessment,
    cfg: MatchingSettings,
    state: MatchingState,
    answer: str,
) -> AnswerOutcome:
    is_correct = answer.strip() == cfg.pairs[state.current].definition.strip()
    attempts_used = state.attempts_used + 1

    # Špatně a ještě zbývají pokusy — stejný pojem znovu
    if not is_correct and attempts_used < cfg.max_attempts:
        return AnswerOutcome(
            state=state.model_copy(update={"attempts_used": attempts_used}),
            is_correct=False,
            finished=False,
        )

    new_state = state.model_copy(
        update={
            "current": state.current + 1,
            "attempts_used": 0,
            "correct_count": state.correct_count + int(is_correct),
        }
    )
    if new_state.current < len(cfg.pairs):
        return AnswerOutcome(state=new_state, is_correct=is_correct, finished=False)

    score_ratio = new_state.correct_count / len(cfg.pairs)
    return AnswerOutcome(
        state=new_state,
        is_correct=is_correct,
        finished=True,
        score=round(score_ratio * 100, 1),
        is_passed=score_ratio >= cfg.pass_threshold,
    )
