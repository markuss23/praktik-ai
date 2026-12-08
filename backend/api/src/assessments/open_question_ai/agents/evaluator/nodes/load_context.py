import logging

from api.src.assessments.open_question_ai.agents.context import load_learn_content
from api.src.assessments.open_question_ai.agents.evaluator.state import EvaluatorState

logger = logging.getLogger(__name__)


def load_context(state: EvaluatorState) -> dict:
    """Načte text learn blocků modulu, u course_final celého kurzu."""
    logger.info("Načítám kontext pro vyhodnocení otevřené odpovědi...")

    learn_content = load_learn_content(
        state["db"], state["course_id"], state["module_id"]
    )
    if learn_content is None:
        return {"error": "Modul/kurz nemá žádný aktivní learn block"}

    logger.info(f"Kontext načten: obsah ({len(learn_content)} zn.)")
    return {"learn_content": learn_content}
