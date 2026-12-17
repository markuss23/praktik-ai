from dataclasses import dataclass

from sqlalchemy.orm import Session

from api.src.assessments.open_question_ai.agents.generator.graph import create_graph


@dataclass
class GeneratedQuestion:
    question: str


class OpenQuestionAIGenerator:
    """Service pro generování personalizované procvičovací otázky pomocí LangGraph."""

    def __init__(self, db: Session, course_id: int, module_id: int | None):
        self.db = db
        self.course_id = course_id
        self.module_id = module_id

    async def generate(self) -> GeneratedQuestion:
        app = create_graph()

        result = await app.ainvoke(
            {
                "db": self.db,
                "course_id": self.course_id,
                "module_id": self.module_id,
            }
        )

        error = result.get("error")
        if error:
            raise ValueError(error)

        return GeneratedQuestion(
            question=result.get("question"),
        )
