"""State pro wiki indexovacího agenta (wiki.md modulů backendu -> vector store)."""

from typing import TypedDict

from pydantic import BaseModel


class WikiPageData(BaseModel):
    """
    Data pro jednu indexovanou stránku (jeden wiki.md).
    """

    # Nadpis stránky (první "# " řádek), ukazuje se LLM jako název zdroje
    title: str
    # Cesta k souboru - jen pro logy a ID chunků, LLM ji nevidí
    file_path: str
    content: str


class WikiAgentState(TypedDict):
    """State pro wiki indexovacího agenta."""

    pages: list[WikiPageData]
