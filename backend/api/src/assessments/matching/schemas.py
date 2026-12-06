from pydantic import BaseModel, ConfigDict, Field, model_validator


class MatchingPair(BaseModel):
    """Jeden pár: pojem + k němu patřící definice."""

    model_config = ConfigDict(extra="forbid")

    term: str = Field(..., min_length=1, description="Pojem (student ho vidí jako otázku)")
    definition: str = Field(..., min_length=1, description="Správná definice k pojmu")


class MatchingSettings(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Prázdné smí být (rozpracovaný test) — start session to odmítne
    pairs: list[MatchingPair] = Field(
        default_factory=list, description="Páry pojem–definice vytvořené lektorem"
    )

    max_attempts: int = Field(
        default=1, ge=1, description="Kolik pokusů má student na jeden pojem"
    )
    pass_threshold: float = Field(
        default=0.75,
        ge=0,
        le=1,
        description="Podíl správně přiřazených pojmů potřebný k 'passed'",
    )

    @model_validator(mode="after")
    def _unique_texts(self):
        # Odpověď se porovnává podle textu definice, duplicity by byly nejednoznačné
        for field in ("term", "definition"):
            texts = [getattr(p, field).strip() for p in self.pairs]
            if len(texts) != len(set(texts)):
                raise ValueError(f"Hodnoty '{field}' v pairs se nesmí opakovat")
        if len(self.pairs) == 1:
            raise ValueError("Přiřazování potřebuje aspoň 2 páry")
        return self


class MatchingState(BaseModel):
    """Stav běhu uložený v session.state."""

    current: int = Field(default=0, ge=0, description="Index aktuálního páru")
    attempts_used: int = Field(
        default=0, ge=0, description="Pokusy spotřebované na aktuální pojem"
    )
    correct_count: int = Field(default=0, ge=0, description="Počet správně přiřazených pojmů")
    order: list[int] = Field(
        default_factory=list,
        description="Zamíchané indexy pairs — pořadí definic v options (stabilní přes reload)",
    )


class MatchingView(BaseModel):
    """Co student vidí — pojem a všechny definice v zamíchaném pořadí."""

    question: str
    options: list[str]
