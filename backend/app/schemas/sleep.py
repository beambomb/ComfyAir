from typing import Optional
from pydantic import BaseModel, Field

TIME_HHMM_PATTERN = r"^(?:[01]\d|2[0-3]):[0-5]\d$"


class SleepScheduleSaveRequest(BaseModel):
    bedtime: Optional[str] = Field(default=None, pattern=TIME_HHMM_PATTERN)
    wake_time: Optional[str] = Field(default=None, pattern=TIME_HHMM_PATTERN)
    initial_temp_c: Optional[int] = Field(default=None, ge=18, le=25)
    pre_cool_minutes: Optional[int] = Field(default=None, ge=0, le=959)
    target_sleep_hours: Optional[float] = Field(default=None, ge=5.0, le=10.0)
    recent_avg_sleep_hours: Optional[float] = Field(default=None, ge=3.0, le=12.0)
    schedule_enabled: Optional[bool] = Field(default=None)


class SleepScheduleResponse(BaseModel):
    bedtime: str
    wake_time: str
    initial_temp_c: int
    pre_cool_minutes: int
    target_sleep_hours: float
    recent_avg_sleep_hours: float
    schedule_enabled: bool
    updated_at: Optional[str] = None
