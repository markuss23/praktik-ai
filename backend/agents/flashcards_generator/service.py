import logging
from pathlib import Path

from langchain_core.messages import HumanMessage, SystemMessage
from sqlalchemy.orm import Session

from agents.base.llm import create_chat_llm, get_llm_config
from agents.flashcards_generator.schemas import Flashcards, is_bad_card
from api import models

logger = logging.getLogger(__name__)

# Model se čte z DB (system_setting, seed.py), prompt z prompt.md
SETTING_KEY = "module_flashcards"
PROMPT = (Path(__file__).parent / "prompt.md").read_text(encoding="utf-8")


async def generate_module_flashcards(
    db: Session, module: models.Module, content: str
) -> Flashcards:
    """Jedno LLM volání: z obsahu modulu vrátí sadu kartiček otázka/odpověď.

    ValueError (i ValidationError) = AI vrátila nepoužitelný výstup.
    """

    cfg = get_llm_config(db, SETTING_KEY)
    llm = create_chat_llm(cfg.model).with_structured_output(
        Flashcards, method="json_schema"
    )
    flashcards: Flashcards = await llm.ainvoke(
        [
            SystemMessage(content=PROMPT),
            HumanMessage(
                content=(
                    f"KURZ: {module.course.title}\n"
                    f"MODUL: {module.title}\n\n"
                    f"OBSAH MODULU:\n{content}"
                )
            ),
        ]
    )
    good = [c for c in flashcards.cards if not is_bad_card(c)]
    if len(good) < len(flashcards.cards):
        logger.info(
            "Kartičky modulu %s: vyřazeno %d z %d",
            module.module_id, len(flashcards.cards) - len(good), len(flashcards.cards),
        )
    flashcards.cards = good
    if not flashcards.cards:
        raise ValueError("AI vrátila prázdnou sadu kartiček")
    return flashcards
