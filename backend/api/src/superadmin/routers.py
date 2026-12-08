from typing import Annotated

from fastapi import APIRouter, Query

from api.database import SessionSqlSessionDependency
from api.dependencies import require_role
from api.src.superadmin.schemas import (
    MentorInteractionLogItem,
    SystemSettingResponse,
)
from api.src.superadmin.controllers import (
    get_mentor_interaction_logs,
    list_system_settings,
)

router = APIRouter(
    prefix="/superadmin",
    tags=["Superadmin"],
    dependencies=[require_role("superadmin")],
)


@router.get("/mentor-logs", operation_id="list_mentor_interaction_logs")
def endp_list_mentor_interaction_logs(
    db: SessionSqlSessionDependency,
    user_id: int | None = None,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[MentorInteractionLogItem]:
    """Vrátí stránku mentor interaction logů. Volitelně filtruje podle user_id."""
    return get_mentor_interaction_logs(db, user_id=user_id, limit=limit, offset=offset)


@router.get("/settings", operation_id="list_system_settings")
def endp_list_system_settings(
    db: SessionSqlSessionDependency,
) -> list[SystemSettingResponse]:
    """Vrátí všechna systémová nastavení pro správu LLM agentů."""
    return list_system_settings(db)
