"""Sada kartiček (structured output z LLM).

Bez závislostí na DB a LLM — importuje ho i api/src/modules/schemas.py.
"""

import re

from pydantic import BaseModel, Field


class Flashcard(BaseModel):
    question: str = Field(description="Jedna otázka na jeden fakt, srozumitelná bez textu modulu.")
    answer: str = Field(description="Krátká odpověď: pár slov, nejvýš jedna věta.")


class Flashcards(BaseModel):
    cards: list[Flashcard] = Field(description="10–20 kartiček.")


# Prompt tyto chyby nezastaví spolehlivě, proto se kartičky ještě odfiltrují.
# Odkaz na zdroj: otázka nedává smysl bez textu modulu.
_SOURCE_REF = re.compile(
    r"\b(podle|v|ve)\s+(tomto\s+)?(autora|textu|materiálu|modulu|příkladu)\b"
    r"|\bvýchozí\w*\s+materiál|\bmodelov\w*\s+situac",
    re.IGNORECASE,
)
# Otázka ano/ne: začíná slovesem místo tázacího slova.
_YES_NO = re.compile(
    r"^(je|jsou|není|nejsou|lze|nelze|má|mají|nemá|může|mohou|musí|platí|stačí|dá|\w+uje)\b",
    re.IGNORECASE,
)
# Dvě otázky v jedné: „Co zlepšuje a co nenahrazuje?“
_COMPOUND = re.compile(r"\ba\s+(co|jak|proč|kdy|kde|kdo|který|jaký|kolik)\b", re.IGNORECASE)


def is_bad_card(card: Flashcard) -> bool:
    """True = kartička porušuje pravidla (odkaz na zdroj, ano/ne, spojená otázka)."""
    q = card.question.strip()
    return bool(_SOURCE_REF.search(q) or _YES_NO.search(q) or _COMPOUND.search(q))
