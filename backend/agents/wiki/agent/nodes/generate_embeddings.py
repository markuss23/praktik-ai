"""Node pro generování embeddingů z wiki stránek (wiki.md a uživatelská příručka)."""

import logging
from langchain_core.documents.base import Document
from langchain_text_splitters import (
    MarkdownHeaderTextSplitter,
    RecursiveCharacterTextSplitter,
)

from agents.wiki.agent.state import WikiAgentState, WikiPageData
from agents.wiki.vector_store import get_wiki_vector_store

logger = logging.getLogger(__name__)

# Úrovně nadpisů, podle kterých se stránka dělí na sekce (kapitola, podkapitola)
_HEADERS = [("#", "h1"), ("##", "h2")]

_header_splitter = MarkdownHeaderTextSplitter(headers_to_split_on=_HEADERS)
_text_splitter = RecursiveCharacterTextSplitter(chunk_size=500, chunk_overlap=100)


def split_page(page: WikiPageData) -> list[str]:
    """Rozdělí stránku na chunky podle nadpisů a delší sekce ještě podle délky.

    """
    chunks: list[str] = []
    for section in _header_splitter.split_text(page.content):
        # nadpis "# " u wiki.md je zároveň titulek stránky - neopakovat ho
        path = [page.title] + [
            section.metadata[key]
            for _, key in _HEADERS
            if key in section.metadata and section.metadata[key] != page.title
        ]
        prefix = " › ".join(path)
        chunks += [
            f"{prefix}\n\n{text}"
            for text in _text_splitter.split_text(section.page_content)
        ]
    return chunks


def generate_embeddings_node(state: WikiAgentState) -> WikiAgentState:
    """Rozseká stránky na chunky a znovu jimi naplní wiki kolekci.

    Kolekce se před indexací celá vymaže, aby v ní nezůstaly chunky ze
    smazaných nebo zkrácených stránek. Během reindexace
    proto wiki chat může krátce odpovídat z neúplného indexu.
    ID chunku = cesta k souboru + index, takže se různá wiki.md navzájem
    nepřepisují ani při shodném nadpisu.
    """
    pages: list[WikiPageData] = state.get("pages", [])

    if not pages:
        # bez stránek index nemažeme — spíš selhalo načtení než že je vše smazané
        logger.warning("Žádné stránky ke zpracování, index ponechávám beze změny")
        return state

    logger.info(f"Generuji embeddingy pro {len(pages)} stránek...")

    vector_store = get_wiki_vector_store()
    vector_store.delete_collection()
    vector_store.create_collection()

    for page in pages:
        texts: list[str] = split_page(page)
        if not texts:
            continue

        documents: list[Document] = [
            Document(
                page_content=text,
                metadata={
                    "title": page.title,
                    "file_path": page.file_path,
                    "chunk_index": idx,
                },
            )
            for idx, text in enumerate(texts)
        ]

        vector_store.add_documents(
            documents,
            ids=[f"{page.file_path}:{idx}" for idx in range(len(documents))],
        )

    return state
