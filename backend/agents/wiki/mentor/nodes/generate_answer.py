"""Node pro generování odpovědi na základě wiki chunků."""

import logging
from langchain_core.messages import HumanMessage, SystemMessage

from agents.base.llm import get_llm_config, create_chat_llm
from agents.wiki.mentor.state import WikiMentorState, ChunkData

logger = logging.getLogger(__name__)

DEFAULT_MODEL = "gpt-6-luna"

DEFAULT_PROMPT = (
    "Jsi asistent, který odpovídá na otázky o projektu POUZE na základě "
    "poskytnutého kontextu z projektové wiki.\n\n"
    "PRAVIDLA:\n"
    "- Odpověz výhradně na základě poskytnutého kontextu\n"
    "- Pokud kontext neobsahuje odpověď, řekni to otevřeně\n"
    "- Odpovídej vždy v češtině a uživateli vykej\n"
    "- Buď stručný a konkrétní"
)

# Pevná pravidla pro veřejný chat. Záměrně nejsou součástí DEFAULT_PROMPT — ten jde
# přepsat v system_setting a pravidla by se ztratila. Kontext (wiki.md) je psaný
# pro uživatele, pravidla jsou jen pojistka proti technickým odpovědím.
PUBLIC_CHAT_RULES = (
    "PRAVIDLA PRO ODPOVĚDI:\n"
    "- Odpovídej z pohledu uživatele aplikace: co má udělat, kde to najde, "
    "jaké podmínky musí splnit (např. být zapsaný v kurzu, mít roli lektora).\n"
    "- Nepopisuj vnitřní fungování systému (endpointy, databázi, soubory, kód). "
    "Pokud se uživatel ptá přímo na to, slušně odmítni a nabídni pomoc s tím, "
    "co se snaží udělat."
)


def _format_chunk(idx: int, chunk: ChunkData) -> str:
    """Naformátuje chunk pro kontext LLM: pořadí, nadpis stránky a text.

    Args:
        idx: Pořadové číslo chunku v kontextu (od 1).
        chunk: Nalezený chunk s metadaty (title = nadpis wiki stránky).
    """
    title = chunk.metadata.get("title", "neznámá stránka")
    return f"[Chunk {idx}] ({title})\n{chunk.content}"


def generate_answer_node(state: WikiMentorState) -> WikiMentorState:
    """
    Vygeneruje odpověď na otázku uživatele na základě nalezených wiki chunků.

    """
    logger.info("Generuji odpoved z wiki obsahu...")

    context_chunks: list[ChunkData] = state.get("context_chunks", [])
    user_message: str = state["message"]
    db = state["db"]

    if not context_chunks:
        return {
            **state,
            "answer": "Omlouvám se, ale nenašel jsem relevantní informace k vaší otázce ve wiki.",
        }

    context_text = "\n\n---\n\n".join(
        _format_chunk(idx, chunk) for idx, chunk in enumerate(context_chunks, 1)
    )

    cfg = get_llm_config(
        db,
        "wiki_mentor_answer",
        default_model=DEFAULT_MODEL,
        default_prompt=DEFAULT_PROMPT,
    )
    # Bez temperature: reasoning modely (gpt-6-*) ji odmítají s 400.
    llm = create_chat_llm(cfg.model, agent=cfg.key)

    messages: list[SystemMessage | HumanMessage] = [
        SystemMessage(content=f"{cfg.prompt}\n\n{PUBLIC_CHAT_RULES}"),
        HumanMessage(
            content=f"KONTEXT Z WIKI:\n{context_text}\n\n---\n\nOTÁZKA:\n{user_message}"
        ),
    ]

    try:
        response = llm.invoke(messages)
        answer = response.text
        logger.info(f"Odpoved vygenerovana ({len(answer)} znaku)")
        return {**state, "answer": answer}
    except Exception as e:
        logger.exception(f"Chyba pri generovani odpovedi: {e}")
        return {
            **state,
            "answer": "Omlouvám se, vyskytla se chyba při generování odpovědi.",
        }
