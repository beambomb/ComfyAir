from typing import Literal, Optional
from pydantic import BaseModel, Field

TIME_HHMM_PATTERN = r"^(?:[01]\d|2[0-3]):[0-5]\d$"


class SleepScheduleRequest(BaseModel):
    bedtime: str = Field(default="22:30", pattern=TIME_HHMM_PATTERN)
    wake_time: str = Field(default="06:00", pattern=TIME_HHMM_PATTERN)
    initial_temp_c: int = Field(default=20, ge=18, le=25)
    pre_cool_minutes: int = Field(default=45, ge=0, le=959)
    target_sleep_hours: float = Field(default=8.0, ge=5.0, le=10.0)
    recent_avg_sleep_hours: float = Field(default=6.5, ge=3.0, le=12.0)
    schedule_enabled: bool = Field(default=True)
    outdoor_temp: float = Field(default=28.0, ge=10.0, le=45.0)
    humidity: float = Field(default=80.0, ge=20.0, le=100.0)
    ac_power_pk: float = Field(default=1.0, ge=0.5, le=5.0)
    electricity_rate_per_kwh: float = Field(default=1444.70, gt=0.0)


class SleepScheduleSaveRequest(BaseModel):
    bedtime: Optional[str] = Field(default=None, pattern=TIME_HHMM_PATTERN)
    wake_time: Optional[str] = Field(default=None, pattern=TIME_HHMM_PATTERN)
    initial_temp_c: Optional[int] = Field(default=None, ge=18, le=25)
    pre_cool_minutes: Optional[int] = Field(default=None, ge=0, le=959)
    target_sleep_hours: Optional[float] = Field(default=None, ge=5.0, le=10.0)
    recent_avg_sleep_hours: Optional[float] = Field(default=None, ge=3.0, le=12.0)
    schedule_enabled: Optional[bool] = Field(default=None)


class SleepCurvePoint(BaseModel):
    offset_minutes: int
    time_label: str
    phase: Literal["onset", "deep", "rem", "wake"]
    phase_label: str
    target_setpoint: int
    smooth_temp_c: float
    power_pct: float
    estimated_watts: int


class SleepDebtSummary(BaseModel):
    planned_duration_hours: float
    daily_need_hours: float
    nightly_delta_hours: float
    weekly_sleep_debt_hours: float
    recovery_nights_needed: int
    status_label: str
    sleep_score: int
    advice: str


class SleepCurveResponse(BaseModel):
    bedtime: str
    wake_time: str
    duration_hours: float
    initial_temp_c: int
    pre_cool_minutes: int
    peak_setpoint_c: int
    ml_model_used: str
    personal_bias_c: float
    schedule_enabled: bool
    points: list[SleepCurvePoint]
    savings_vs_constant_initial_kwh: float
    savings_vs_constant_initial_idr: int
    savings_vs_constant_initial_pct: float
    sleep_debt: SleepDebtSummary
    automation_mode: str


class SleepScheduleResponse(BaseModel):
    bedtime: str
    wake_time: str
    initial_temp_c: int
    pre_cool_minutes: int
    target_sleep_hours: float
    recent_avg_sleep_hours: float
    schedule_enabled: bool
    updated_at: Optional[str] = None
