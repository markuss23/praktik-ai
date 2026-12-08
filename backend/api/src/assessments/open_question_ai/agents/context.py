from sqlalchemy import select
from sqlalchemy.orm import Session

from api import models


def load_learn_content(
    db: Session, course_id: int, module_id: int | None
) -> str | None:
    """Text aktivních learn blocků modulu, u course_final (module_id None) všech aktivních modulů kurzu.

    None = žádný aktivní learn block.
    """
    stmt = (
        select(models.LearnBlock)
        .join(models.LearnBlock.module)
        .where(
            models.Module.course_id == course_id,
            models.Module.is_active.is_(True),
            models.LearnBlock.is_active.is_(True),
        )
        .order_by(models.Module.module_id, models.LearnBlock.learn_id)
    )
    if module_id is not None:
        stmt = stmt.where(models.Module.module_id == module_id)

    learn_blocks = db.scalars(stmt).all()
    if not learn_blocks:
        return None
    return "\n\n".join(f"## {lb.title}\n{lb.content}" for lb in learn_blocks)
