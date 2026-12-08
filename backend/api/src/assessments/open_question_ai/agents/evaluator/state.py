from typing import NotRequired, TypedDict

from sqlalchemy.orm import Session


class EvaluatorState(TypedDict):
    db: Session
    answer: str
    course_id: int
    # None = course_final -> obsah všech modulů kurzu
    module_id: int | None
    question: str
    # Blok AI stylu z profilu ("" = bez stylu)
    ai_style: str
    # Načteno z DB
    learn_content: NotRequired[str]
    # Výstup LLM
    ai_response: NotRequired[str]
    score: NotRequired[float]
    # Výsledek
    error: NotRequired[str | None]
