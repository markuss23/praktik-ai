from fastapi import HTTPException
from sqlalchemy.orm import Session

from api.src.assessments.socratic_dialog.schemas import SocraticDialogSettings
from api.src.assessments.socratic_dialog_ai.schemas import (
    SocraticDialogAIState,
    SocraticDialogAITurn,
)

# Průběh rozhovoru je stejný jako u socratic_dialog_ai — liší se jen start
from api.src.assessments.socratic_dialog_ai.service import evaluate_answer, view


async def initial_state(
    db: Session, user, course_assessment, cfg: SocraticDialogSettings
) -> SocraticDialogAIState:
    """Téma a první otázka z nastavení lektora, bez volání AI. elo = cfg.start_elo."""
    if not cfg.topic.strip() or not cfg.first_question.strip():
        raise HTTPException(
            status_code=422, detail="Lektor zatím nezadal téma a první otázku."
        )
    return SocraticDialogAIState(
        topic=cfg.topic.strip(),
        turns=[
            SocraticDialogAITurn(role="assistant", content=cfg.first_question.strip())
        ],
        elo=cfg.start_elo,
    )


__all__ = ["evaluate_answer", "initial_state", "view"]
