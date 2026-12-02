"""Sleep scheduling, circadian curve simulation, and sleep debt API routes."""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, Depends

from app.api.deps import get_current_user, get_optional_user
from app.core.storage import get_storage
from app.schemas.sleep import (
    SleepCurveResponse,
    SleepScheduleRequest,
    SleepScheduleResponse,
    SleepScheduleSaveRequest,
)
from app.services.sleep_service import generate_sleep_curve

router = APIRouter(prefix="/sleep", tags=["Sleep"])


@router.post("/curve", response_model=SleepCurveResponse)
def simulate_sleep_curve(
    req: SleepScheduleRequest,
    user: dict[str, Any] | None = Depends(get_optional_user),
):
    user_id = user["user_id"] if user else None
    return generate_sleep_curve(req, user_id=user_id)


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
