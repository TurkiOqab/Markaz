from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_center_scope, get_current_actor as get_current_chief
from app.models import Chief, DailyTakmeel
from app.routes.maintenance import reconcile_takmeel_vehicles
from app.schemas.takmeel import TakmeelOut, TakmeelUpsert

router = APIRouter(prefix="/api/takmeel", tags=["takmeel"])


def _get_for(db: Session, d: date, center: int | None) -> DailyTakmeel | None:
    stmt = select(DailyTakmeel).where(DailyTakmeel.date == d)
    stmt = (
        stmt.where(DailyTakmeel.center_id == center)
        if center is not None
        else stmt.where(DailyTakmeel.center_id.is_(None))
    )
    return db.execute(stmt).scalar_one_or_none()


@router.get("/today")
def get_today(
    db: Session = Depends(get_db),
    _chief: Chief = Depends(get_current_chief),
    center: int | None = Depends(get_center_scope),
) -> dict:
    rec = _get_for(db, date.today(), center)
    if rec is None:
        return {"data": None}
    return {"data": TakmeelOut.model_validate(rec).model_dump(mode="json")}


@router.put("/today")
def upsert_today(
    payload: TakmeelUpsert,
    db: Session = Depends(get_db),
    _chief: Chief = Depends(get_current_chief),
    center: int | None = Depends(get_center_scope),
) -> dict:
    today = date.today()
    rec = _get_for(db, today, center)
    if rec is None:
        rec = DailyTakmeel(date=today, center_id=center, **payload.model_dump())
        db.add(rec)
    else:
        for field, value in payload.model_dump().items():
            setattr(rec, field, value)
    # Two-way sync: reconcile emergency-maintenance records from the vehicle states.
    reconcile_takmeel_vehicles(db, center, payload.payload.get("vehicles"))
    db.commit()
    db.refresh(rec)
    return {"data": TakmeelOut.model_validate(rec).model_dump(mode="json")}
