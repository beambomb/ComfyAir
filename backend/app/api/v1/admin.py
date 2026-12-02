from typing import Any, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.api.deps import require_admin
from app.core.storage import get_storage
from app.schemas.admin import AdminSavingsLogItem, AdminUserSummary

router = APIRouter(prefix="/admin", tags=["Admin"])


@router.get("/users", response_model=list[AdminUserSummary])
def list_users(_admin: dict[str, Any] = Depends(require_admin)):
    rows = get_storage().list_users_with_stats()
    return [AdminUserSummary(**r) for r in rows]


@router.get("/savings/logs", response_model=list[AdminSavingsLogItem])
def list_all_savings_logs(
    period: Optional[Literal["daily", "weekly", "monthly"]] = Query(None),
    user_id: Optional[str] = Query(None),
    exclude_self: bool = Query(False),
    admin: dict[str, Any] = Depends(require_admin),
):
    exclude_user_id = admin["user_id"] if (exclude_self and not user_id) else None
    rows = get_storage().list_all_savings_logs(
        period=period,
        user_id=user_id,
        exclude_user_id=exclude_user_id,
    )
    return [AdminSavingsLogItem(**r) for r in rows]


@router.delete("/users/{user_id}")
def delete_user(
    user_id: str,
    admin: dict[str, Any] = Depends(require_admin),
):
    if user_id == admin["user_id"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tidak dapat menghapus akun sendiri",
        )
    deleted = get_storage().delete_user(user_id)
    if not deleted:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Pengguna tidak ditemukan",
        )
    return {"status": "deleted", "user_id": user_id}
