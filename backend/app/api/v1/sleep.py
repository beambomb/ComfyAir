"""Sleep scheduling API routes."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user
from app.core.storage import get_storage
from app.schemas.sleep import (
    SleepScheduleResponse,
    SleepScheduleSaveRequest,
)

router = APIRouter(prefix="/sleep", tags=["Sleep"])


@router.get("/schedule", response_model=SleepScheduleResponse)
def get_sleep_schedule(user: dict[str, Any] = Depends(get_current_user)):
    row = get_storage().get_sleep_schedule(user["user_id"])
    return SleepScheduleResponse(
        bedtime=str(row["bedtime"]),
        wake_time=str(row["wake_time"]),
        initial_temp_c=int(row["initial_temp_c"]),
        pre_cool_minutes=int(row.get("pre_cool_minutes", 45)),
        target_sleep_hours=float(row["target_sleep_hours"]),
        recent_avg_sleep_hours=float(row["recent_avg_sleep_hours"]),
        schedule_enabled=bool(row["schedule_enabled"]),
        updated_at=row.get("updated_at"),
    )


@router.put("/schedule", response_model=SleepScheduleResponse)
def update_sleep_schedule(
    req: SleepScheduleSaveRequest,
    user: dict[str, Any] = Depends(get_current_user),
):
    updates = req.model_dump(exclude_none=True)
    row = get_storage().upsert_sleep_schedule(user["user_id"], updates)
    return SleepScheduleResponse(
        bedtime=str(row["bedtime"]),
        wake_time=str(row["wake_time"]),
        initial_temp_c=int(row["initial_temp_c"]),
        pre_cool_minutes=int(row.get("pre_cool_minutes", 45)),
        target_sleep_hours=float(row["target_sleep_hours"]),
        recent_avg_sleep_hours=float(row["recent_avg_sleep_hours"]),
        schedule_enabled=bool(row["schedule_enabled"]),
        updated_at=row.get("updated_at"),
    )
