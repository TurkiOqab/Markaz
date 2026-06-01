"""Work-hours singleton — drives the auto-routing decision when د registers
a new report (دوام → إنجاز, خارج الدوام → واجب).

Read: any logged-in actor (so the د/إنجاز/واجب UIs can show the boundary).
Write: admin only — region-level config decision.
"""

from typing import Any

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_current_actor, get_current_chief
from app.models import WorkHoursSettings
from app.schemas.work_hours import WorkHoursOut, WorkHoursUpdate

router = APIRouter(prefix="/api/work-hours", tags=["work-hours"])


def _get_row(db: Session) -> WorkHoursSettings:
    """Defensively create the singleton row if it was somehow not seeded."""
    row = db.get(WorkHoursSettings, 1)
    if row is None:
        row = WorkHoursSettings(id=1)
        db.add(row)
        db.commit()
        db.refresh(row)
    return row


@router.get("", response_model=WorkHoursOut)
def get_work_hours(
    db: Session = Depends(get_db),
    _: Any = Depends(get_current_actor),
):
    return WorkHoursOut.model_validate(_get_row(db))


@router.put("", response_model=WorkHoursOut)
def update_work_hours(
    body: WorkHoursUpdate,
    db: Session = Depends(get_db),
    _: Any = Depends(get_current_chief),
):
    row = _get_row(db)
    row.start_time = body.start_time
    row.end_time = body.end_time
    db.commit()
    db.refresh(row)
    return WorkHoursOut.model_validate(row)
