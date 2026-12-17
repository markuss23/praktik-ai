"""Interakční formát „sokratovský dialog“ — téma a první otázku zadá lektor.

Popis metodiky a průběhu: README.md v této složce.
"""

from api.src.assessments.socratic_dialog.schemas import (
    SocraticDialogSettings as Settings,
)
from api.src.assessments.socratic_dialog.service import (
    evaluate_answer,
    initial_state,
    view,
)
from api.src.assessments.socratic_dialog_ai.schemas import (
    SocraticDialogAIState as State,
)

# Odpověď student píše — submit_answer kontroluje rychlost psaní
TYPED_ANSWER = True

__all__ = ["Settings", "State", "evaluate_answer", "initial_state", "view"]
