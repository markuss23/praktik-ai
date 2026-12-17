import logging

from api.src.assessments.open_question_ai.agents.context import load_learn_content
from api.src.assessments.open_question_ai.agents.generator.state import GeneratorState

logger = logging.getLogger(__name__)


def load_context(state: GeneratorState) -> dict:
    """Načte text learn blocků modulu, u course_final celého kurzu."""
    logger.info("Načítám kontext pro generování otevřené otázky...")

    learn_content = load_learn_content(
        state["db"], state["course_id"], state["module_id"]
    )
    if learn_content is None:
        return {"error": "Modul/kurz nemá žádný aktivní learn block"}

    logger.info(f"Kontext načten: obsah ({len(learn_content)} zn.)")
    return {"learn_content": learn_content}
