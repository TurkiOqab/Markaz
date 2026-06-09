"""Leaves: nested per-employee CRUD plus global priority/active/returns endpoints."""

from fastapi import (
    APIRouter,
    Depends,
    File,
    HTTPException,
    Query,
    Response,
    UploadFile,
    status,
)
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_chief
from app.models import Chief, Employee, Leave, Team
from app.schemas.leaves import (
    ANNUAL_QUOTA,
    LeaveCreate,
    LeaveUpdate,
)
from app.services.leaves import (
    ANNUAL_TYPE,
    SICK_TYPE,
    active_today,
    annual_used_in_year,
    build_summary,
    has_overlap,
    leave_days,
    priority_ranking,
    returns_today,
    serialize_leave,
)
from app.services.uploads import delete_leave_report, save_leave_report

employees_router = APIRouter(prefix="/api/employees", tags=["leaves"])
global_router = APIRouter(prefix="/api/leaves", tags=["leaves"])


def _load_dirs(db: Session) -> tuple[dict[int, Employee], dict[int, Team]]:
    employees = {e.id: e for e in db.execute(select(Employee)).scalars().all()}
    teams = {t.id: t for t in db.execute(select(Team)).scalars().all()}
    return employees, teams


def _get_employee_or_404(db: Session, employee_id: int) -> Employee:
    emp = db.get(Employee, employee_id)
    if emp is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الموظف غير موجود")
    return emp


def _get_leave_or_404(db: Session, employee_id: int, leave_id: int) -> Leave:
    lv = db.get(Leave, leave_id)
    if lv is None or lv.employee_id != employee_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الإجازة غير موجودة")
    return lv


def _balance_warning(used_after: int) -> str | None:
    if used_after > ANNUAL_QUOTA:
        return f"تنبيه: تم تجاوز الرصيد السنوي ({ANNUAL_QUOTA} يوم)"
    return None


# ---------- Per-employee ----------


@employees_router.get("/{employee_id}/leaves")
def list_leaves(
    employee_id: int,
    db: Session = Depends(get_db),
    _chief: Chief = Depends(get_current_chief),
) -> dict:
    _get_employee_or_404(db, employee_id)
    rows = (
        db.execute(
            select(Leave)
            .where(Leave.employee_id == employee_id)
            .order_by(Leave.start_date.desc(), Leave.id.desc())
        )
        .scalars()
        .all()
    )
    employees, teams = _load_dirs(db)
    items = [serialize_leave(lv, employees, teams) for lv in rows]
    summary = build_summary(db, employee_id)
    return {"data": {"items": items, "total": len(items), "summary": summary}}


@employees_router.post(
    "/{employee_id}/leaves", status_code=status.HTTP_201_CREATED
)
def create_leave(
    employee_id: int,
    payload: LeaveCreate,
    db: Session = Depends(get_db),
    _chief: Chief = Depends(get_current_chief),
) -> dict:
    emp = _get_employee_or_404(db, employee_id)
    if has_overlap(db, employee_id, payload.start_date, payload.end_date):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="توجد إجازة أخرى متداخلة في هذه الفترة",
        )
    leave = Leave(
        employee_id=employee_id,
        type=payload.type,
        start_date=payload.start_date,
        end_date=payload.end_date,
        reason=payload.reason,
        return_team_id=payload.return_team_id if payload.type == SICK_TYPE else None,
        original_team_id=emp.team_id,
    )
    db.add(leave)
    db.commit()
    db.refresh(leave)
    employees, teams = _load_dirs(db)
    response: dict = {"data": serialize_leave(leave, employees, teams)}
    if payload.type == ANNUAL_TYPE:
        used = annual_used_in_year(db, employee_id, payload.start_date.year)
        warning = _balance_warning(used)
        if warning:
            response["warning"] = warning
    return response


@employees_router.patch("/{employee_id}/leaves/{leave_id}")
def update_leave(
    employee_id: int,
    leave_id: int,
    payload: LeaveUpdate,
    db: Session = Depends(get_db),
    _chief: Chief = Depends(get_current_chief),
) -> dict:
    _get_employee_or_404(db, employee_id)
    leave = _get_leave_or_404(db, employee_id, leave_id)
    data = payload.model_dump(exclude_unset=True)
    new_start = data.get("start_date", leave.start_date)
    new_end = data.get("end_date", leave.end_date)
    if new_end < new_start:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="تاريخ النهاية يجب أن يكون بعد تاريخ البداية",
        )
    if has_overlap(db, employee_id, new_start, new_end, exclude_id=leave_id):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="توجد إجازة أخرى متداخلة في هذه الفترة",
        )
    new_type = data.get("type", leave.type)
    if new_type != SICK_TYPE:
        # Drop return_team if no longer a sick leave.
        leave.return_team_id = None
    for field, value in data.items():
        if field == "return_team_id" and new_type != SICK_TYPE:
            continue
        setattr(leave, field, value)
    db.commit()
    db.refresh(leave)
    employees, teams = _load_dirs(db)
    response: dict = {"data": serialize_leave(leave, employees, teams)}
    if leave.type == ANNUAL_TYPE:
        used = annual_used_in_year(db, employee_id, leave.start_date.year)
        warning = _balance_warning(used)
        if warning:
            response["warning"] = warning
    return response


@employees_router.delete(
    "/{employee_id}/leaves/{leave_id}", status_code=status.HTTP_204_NO_CONTENT
)
def delete_leave(
    employee_id: int,
    leave_id: int,
    db: Session = Depends(get_db),
    _chief: Chief = Depends(get_current_chief),
) -> Response:
    _get_employee_or_404(db, employee_id)
    leave = _get_leave_or_404(db, employee_id, leave_id)
    delete_leave_report(leave_id)
    db.delete(leave)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@employees_router.post("/{employee_id}/leaves/{leave_id}/report")
def upload_leave_report(
    employee_id: int,
    leave_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
    _chief: Chief = Depends(get_current_chief),
) -> dict:
    _get_employee_or_404(db, employee_id)
    leave = _get_leave_or_404(db, employee_id, leave_id)
    if leave.type != SICK_TYPE:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="رفع التقرير متاح للإجازات المرضية فقط",
        )
    leave.report_path = save_leave_report(leave_id, file)
    db.commit()
    db.refresh(leave)
    employees, teams = _load_dirs(db)
    return {"data": serialize_leave(leave, employees, teams)}


@employees_router.delete(
    "/{employee_id}/leaves/{leave_id}/report",
    status_code=status.HTTP_204_NO_CONTENT,
)
def delete_leave_report_route(
    employee_id: int,
    leave_id: int,
    db: Session = Depends(get_db),
    _chief: Chief = Depends(get_current_chief),
) -> Response:
    _get_employee_or_404(db, employee_id)
    leave = _get_leave_or_404(db, employee_id, leave_id)
    delete_leave_report(leave_id)
    leave.report_path = None
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# ---------- Global ----------


@global_router.get("/priority")
def get_priority(
    team_id: int | None = Query(default=None),
    shift: str | None = Query(default=None),
    q: str | None = Query(default=None, description="Search by name or national_id"),
    db: Session = Depends(get_db),
    _chief: Chief = Depends(get_current_chief),
) -> dict:
    items = priority_ranking(db, team_id=team_id, shift=shift, search=q)
    return {"data": {"items": items, "total": len(items)}}


@global_router.get("/active")
def get_active(
    db: Session = Depends(get_db),
    _chief: Chief = Depends(get_current_chief),
) -> dict:
    items = active_today(db)
    return {"data": {"items": items, "total": len(items)}}


@global_router.get("/returns-today")
def get_returns_today(
    db: Session = Depends(get_db),
    _chief: Chief = Depends(get_current_chief),
) -> dict:
    items = returns_today(db)
    return {"data": {"items": items, "total": len(items)}}
