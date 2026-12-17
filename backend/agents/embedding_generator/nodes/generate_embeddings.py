# """Node pro generování embeddingů."""
import logging
import re
from html.parser import HTMLParser

from sqlalchemy import text
from langchain_text_splitters import RecursiveCharacterTextSplitter

from agents.vector_store import COLLECTION_NAME, get_vector_store
from agents.embedding_generator.state import AgentState
from agents.embedding_generator.state import LearnBlockData

logger = logging.getLogger(__name__)

# Blokové tagy oddělují odstavce — splitter pak řeže na prázdných řádcích, ne uprostřed věty
BLOCK_TAGS = {
    "p",
    "div",
    "br",
    "li",
    "ul",
    "ol",
    "blockquote",
    "table",
    "tr",
    "pre",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
}


class _TextExtractor(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts: list[str] = []

    def handle_starttag(self, tag, attrs):
        if tag in BLOCK_TAGS:
            self.parts.append("\n\n")

    def handle_endtag(self, tag):
        if tag in BLOCK_TAGS:
            self.parts.append("\n\n")

    def handle_data(self, data):
        # Zalomení řádků uvnitř HTML textu je jen mezera
        self.parts.append(re.sub(r"\s+", " ", data))


def html_to_text(html: str) -> str:
    """HTML obsahu bloku → prostý text s odstavci oddělenými prázdným řádkem (entity se převedou)."""
    parser = _TextExtractor()
    parser.feed(html)
    parser.close()
    text = re.sub(r" *\n *", "\n", "".join(parser.parts))
    return re.sub(r"\n{3,}", "\n\n", text).strip()


def generate_embeddings_node(state: AgentState) -> dict:
    """Přegeneruje chunky kurzu: nejdřív spočítá všechny embeddingy, pak je upsertne
    a až nakonec smaže staré chunky, které v nové sadě nejsou.

    Selhání OpenAI nic nezmění. Selhání při zápisu nechá staré i nové chunky vedle
    sebe do dalšího běhu, kurz ale nikdy nezůstane bez embeddingů.
    """
    learn_blocks: list[LearnBlockData] = state.get("learn_blocks", [])
    course_id = state["course_id"]

    text_splitter = RecursiveCharacterTextSplitter(
        chunk_size=1500,  # ~300–400 tokenů — celý odstavec i s okolím, ne vytržená věta
        chunk_overlap=200,  # chunk overlap (characters)
        add_start_index=True,  # track index in original document
    )

    texts: list[str] = []
    metadatas: list[dict] = []
    ids: list[str] = []
    for learn_block in learn_blocks:
        chunks = text_splitter.split_text(html_to_text(learn_block.content))
        logger.info(f"  • Learn block {learn_block.learn_id}: {len(chunks)} chunků")
        for idx, chunk in enumerate(chunks):
            # Chunk vytržený z bloku neví, o čem je — cesta kurz > modul > blok mu dá kontext
            # pro vyhledávání i pro mentora (může odkázat „viz blok X“)
            texts.append(f"{learn_block.breadcrumb}\n{chunk}")
            metadatas.append(
                {
                    "learn_block_id": learn_block.learn_id,
                    "learn_block_title": learn_block.title,
                    "module_id": learn_block.module_id,
                    "course_id": course_id,
                    "chunk_index": idx,
                }
            )
            ids.append(f"{learn_block.learn_id}_{idx}")

    if texts:
        vector_store = get_vector_store()
        logger.info(f"Generuji embeddingy pro {len(texts)} chunků...")
        embeddings = vector_store.embeddings.embed_documents(texts)
        # Stejná id = upsert (PGVector ON CONFLICT DO UPDATE)
        vector_store.add_embeddings(texts, embeddings, metadatas=metadatas, ids=ids)
    else:
        logger.warning("Žádné learn blocky k zpracování")

    # Chunky smazaných a zkrácených bloků pryč — až po úspěšném zápisu nových
    db = state["db"]
    deleted = db.execute(
        text(
            "DELETE FROM langchain_pg_embedding e USING langchain_pg_collection c "
            "WHERE e.collection_id = c.uuid AND c.name = :collection "
            "AND e.cmetadata->>'course_id' = :course_id "
            "AND NOT (e.id = ANY(CAST(:ids AS varchar[])))"
        ),
        {"collection": COLLECTION_NAME, "course_id": str(course_id), "ids": ids},
    ).rowcount
    db.commit()
    logger.info(f"Smazáno {deleted} starých chunků kurzu {course_id}")

    return {"blocks_processed": len(learn_blocks), "chunks_created": len(texts)}
