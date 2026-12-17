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


class CardVerdict(BaseModel):
    """Hodnocení jedné kartičky LLM soudcem podle rubriky (Wozniak, Matuschak)."""

    index: int = Field(description="Číslo hodnocené kartičky ze vstupu.")
    true_to_source: bool = Field(description="Odpověď je pravdivá a opravdu je v obsahu modulu.")
    atomic: bool = Field(description="Kartička nese jeden fakt.")
    unambiguous: bool = Field(description="Otázka má jednu jednoznačnou odpověď.")
    context_free: bool = Field(
        description="Otázka dává smysl bez textu modulu: žádný odkaz na zdroj ani postavy z příkladu."
    )
    concise_answer: bool = Field(description="Odpověď je pár slov, nejvýš jedna věta.")
    not_guessable: bool = Field(description="Odpověď nejde uhodnout ze samotné otázky.")
    key_idea: bool = Field(description="Kartička nese klíčovou myšlenku modulu, ne kuriozitu.")
    rewrite: Flashcard | None = Field(
        description="Opravená kartička, která splní všechna kritéria. Null, když kartička projde, "
        "nebo když je nepravdivá či nepodstatná."
    )

    def passes(self) -> bool:
        return all(
            (self.true_to_source, self.atomic, self.unambiguous, self.context_free,
             self.concise_answer, self.not_guessable, self.key_idea)
        )


class JudgeResult(BaseModel):
    verdicts: list[CardVerdict] = Field(description="Jeden verdikt pro každou kartičku ze vstupu.")


def apply_verdicts(cards: list[Flashcard], verdicts: list[CardVerdict]) -> list[Flashcard]:
    """Kartička projde, nebo ji nahradí přepis soudce, jinak se vyřadí.

    Nepravdivou nebo nepodstatnou kartičku přepis nezachrání. Přepis musí projít i `is_bad_card`.
    Kartička bez verdiktu zůstane (prošla už regexem).
    """
    by_index = {v.index: v for v in verdicts}
    result = []
    for i, card in enumerate(cards, start=1):
        v = by_index.get(i)
        if v is None or v.passes():
            result.append(card)
        elif v.true_to_source and v.key_idea and v.rewrite and not is_bad_card(v.rewrite):
            result.append(v.rewrite)
    return result
