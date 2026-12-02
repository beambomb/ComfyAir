from typing import Optional
from pydantic import BaseModel


class AdminUserSummary(BaseModel):
    user_id: str
    name: str
    email: str
    role: str
    is_verified: bool
    preferred_city: str
    ac_power_pk: float
    savings_log_count: int
    total_saved_idr: float
    created_at: Optional[str] = None


class AdminSavingsLogItem(BaseModel):
    log_id: str
    user_id: str
    user_name: str
    user_email: str
    user_role: str
    log_date: str
    estimated_kwh_baseline: float
    estimated_kwh_optimized: float
    saved_cost_idr: float
    created_at: str
