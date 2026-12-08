from sqlalchemy import select
from sqlalchemy.orm import Session

from api import models
from api.src.superadmin.schemas import (
    MentorInteractionLogItem,
    SystemSettingResponse,
)


def get_mentor_interaction_logs(
    db: Session,
    user_id: int | None = None,
    limit: int = 20,
    offset: int = 0,
) -> list[MentorInteractionLogItem]:
    """Vrátí seznam mentor interaction logů, volitelně filtrovaný podle user_id."""
    stm = select(models.MentorInteractionLog).where(
        models.MentorInteractionLog.is_active.is_(True)
    )

    if user_id is not None:
        stm = stm.where(models.MentorInteractionLog.user_id == user_id)

    stm = (
        stm.order_by(models.MentorInteractionLog.created_at.desc())
        .limit(limit)
        .offset(offset)
    )

    logs = db.execute(stm).scalars().all()
    return [MentorInteractionLogItem.model_validate(log) for log in logs]


# ---------- SystemSetting ----------


def list_system_settings(db: Session) -> list[SystemSettingResponse]:
    """Vrátí všechna aktivní systémová nastavení."""
    stm = (
        select(models.SystemSetting)
        .where(models.SystemSetting.is_active.is_(True))
        .order_by(models.SystemSetting.key)
    )
    rows = db.execute(stm).scalars().all()
    return [SystemSettingResponse.model_validate(row) for row in rows]

