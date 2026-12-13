import json
import logging
from pathlib import Path

from langchain_core.messages import HumanMessage, SystemMessage
from sqlalchemy.orm import Session

from agents.base.llm import create_chat_llm, get_llm_config
from agents.flashcards_generator.schemas import (
    Flashcard,
    Flashcards,
    JudgeResult,
    apply_verdicts,
    is_bad_card,
)
from api import models

logger = logging.getLogger(__name__)

# Modely se čtou z DB (system_setting, seed.py), prompty z .md souborů
SETTING_KEY = "module_flashcards"
JUDGE_SETTING_KEY = "module_flashcards_judge"
PROMPT = (Path(__file__).parent / "prompt.md").read_text(encoding="utf-8")
JUDGE_PROMPT = (Path(__file__).parent / "judge_prompt.md").read_text(encoding="utf-8")


def _module_block(module: models.Module, content: str) -> str:
    return f"KURZ: {module.course.title}\nMODUL: {module.title}\n\nOBSAH MODULU:\n{content}"


async def _judge(
    db: Session, module: models.Module, content: str, cards: list[Flashcard]
) -> list[Flashcard]:
    """LLM soudce ohodnotí kartičky podle rubriky; vadné přeformuluje, nebo vyřadí."""
    cfg = get_llm_config(db, JUDGE_SETTING_KEY)
    llm = create_chat_llm(cfg.model, agent=cfg.key).with_structured_output(
        JudgeResult, method="json_schema"
    )
    numbered = [{"index": i, **c.model_dump()} for i, c in enumerate(cards, start=1)]
    result: JudgeResult = await llm.ainvoke(
        [
            SystemMessage(content=JUDGE_PROMPT),
            HumanMessage(
                content=(
                    f"{_module_block(module, content)}\n\n"
                    f"KARTIČKY:\n{json.dumps(numbered, ensure_ascii=False, indent=1)}"
                )
            ),
        ]
    )
    return apply_verdicts(cards, result.verdicts)


async def generate_module_flashcards(
    db: Session, module: models.Module, content: str
) -> Flashcards:
    """Z obsahu modulu vrátí sadu kartiček otázka/odpověď.

    Generátor (LLM) → regex filtr (`is_bad_card`) → LLM soudce s rubrikou.
    ValueError (i ValidationError) = AI vrátila nepoužitelný výstup.
    """

    cfg = get_llm_config(db, SETTING_KEY)
    llm = create_chat_llm(cfg.model, agent=cfg.key).with_structured_output(
        Flashcards, method="json_schema"
    )
    flashcards: Flashcards = await llm.ainvoke(
        [SystemMessage(content=PROMPT), HumanMessage(content=_module_block(module, content))]
    )
    generated = len(flashcards.cards)
    cards = [c for c in flashcards.cards if not is_bad_card(c)]
    if not cards:
        raise ValueError("AI vrátila prázdnou sadu kartiček")
    after_regex = len(cards)

    # Soudce je jen další filtr kvality: když selže, uloží se sada po regexu.
    try:
        judged = await _judge(db, module, content, cards)
        # Přepis je nový objekt, původní kartička, která prošla, zůstává stejným objektem
        originals = {id(c) for c in cards}
        rewritten = sum(id(c) not in originals for c in judged)
        logger.info(
            "Soudce kartiček modulu %s: přepsáno %d, vyřazeno %d",
            module.module_id, rewritten, after_regex - len(judged),
        )
        cards = judged
    except Exception:
        logger.warning("Soudce kartiček modulu %s selhal", module.module_id, exc_info=True)
    logger.info(
        "Kartičky modulu %s: vygenerováno %d, po regexu %d, po soudci %d",
        module.module_id, generated, after_regex, len(cards),
    )
    if not cards:
        raise ValueError("Soudce vyřadil všechny kartičky")
    flashcards.cards = cards
    return flashcards
