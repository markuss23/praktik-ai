"""Interakční formát „přiřazování“ (pojem -> definice).

Rozhraní stejné jako closed_questions (viz closed_questions/__init__.py).
Student dostává pojmy po jednom, v options jsou všechny definice zamíchané.
"""

from api.src.assessments.matching.schemas import (
    MatchingState as State,
    MatchingSettings as Settings,
)
from api.src.assessments.matching.service import (
    evaluate_answer,
    initial_state,
    view,
)

__all__ = ["State", "Settings", "evaluate_answer", "initial_state", "view"]
