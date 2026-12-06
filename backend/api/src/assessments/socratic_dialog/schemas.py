from pydantic import Field

from api.src.assessments.socratic_dialog_ai.schemas import SocraticDialogAISettings


# Stejné jako socratic_dialog_ai (kroky, elo, validace) + téma a první otázka od lektora.
# Prázdné smí být (rozpracované nastavení) — start session to odmítne.
class SocraticDialogSettings(SocraticDialogAISettings):
    topic: str = Field(
        default="", max_length=200, description="Téma rozhovoru zadané lektorem."
    )
    first_question: str = Field(
        default="",
        max_length=500,
        description="První otázka, kterou lektor položí studentovi.",
    )
