from typing import NotRequired, TypedDict
from sqlalchemy.orm import Session


class GeneratorState(TypedDict):
    db: Session
    course_id: int
    # None = course_final -> obsah všech modulů kurzu
    module_id: int | None
    # Načteno z DB
    learn_content: NotRequired[str]

    # Vygenerováno
    question: NotRequired[str]
