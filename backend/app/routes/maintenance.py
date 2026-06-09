"""Emergency maintenance API (الصيانة الطارئة) for the إنجاز role.

A ``MaintenanceRecord`` is the source of truth for an active breakdown and is
kept in sync both ways:
- vehicles  ↔ ``Vehicle.status`` (so the daily takmeel reflects breakdowns; and a
  breakdown set in the takmeel reconciles back into a maintenance record),
- equipment ↔ ``InventoryEquipment.condition`` (معطّلة while down, جاهزة when fixed).
"""

from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import (
    actor_can_access_center,
    get_center_scope,
    get_current_actor,
)
from app.models import (
    AppUser,
    Chief,
    InventoryEquipment,
    MaintenanceRecord,
    Vehicle,
)
from app.schemas.common import ListResponse
from app.schemas.maintenance import (
    MaintenanceCreate,
    MaintenanceOut,
    MaintenanceUpdate,
)

router = APIRouter(prefix="/api/maintenance", tags=["maintenance"])

Actor = Chief | AppUser

# Maintenance state → live vehicle status (so the takmeel reflects it).
VEHICLE_STATUS_FOR = {
    "عطلانة بالمقر": "خارج الخدمة",
    "في الصيانة": "صيانة",
    "جاهزة": "في الخدمة",
}


# --------------------------------------------------------------------------- #
# Helpers
# --------------------------------------------------------------------------- #


def _write_center(db: Session, actor: Actor, scope: int | None, center_id: int | None) -> int | None:
    if center_id is not None:
        if not actor_can_access_center(db, actor, center_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="غير مصرح بهذا المركز")
        return center_id
    return scope


def _read_center(db: Session, actor: Actor, scope: int | None, center_id: int | None) -> int | None:
    return _write_center(db, actor, scope, center_id)


def _days_since(entered: date) -> int:
    return max(0, (date.today() - entered).days)


def _to_out(rec: MaintenanceRecord) -> dict:
    out = MaintenanceOut.model_validate(rec)
    out.days_since = _days_since(rec.entered_at)
    return out.model_dump(mode="json")


def _apply_vehicle_status(veh: Vehicle, state: str) -> None:
    veh.status = VEHICLE_STATUS_FOR.get(state, veh.status)


def _apply_equipment_condition(eq: InventoryEquipment, state: str) -> None:
    eq.condition = "جاهزة" if state == "جاهزة" else "معطّلة"


def _active_vehicle_record(db: Session, vehicle_id: int) -> MaintenanceRecord | None:
    return db.execute(
        select(MaintenanceRecord).where(
            MaintenanceRecord.target_type == "vehicle",
            MaintenanceRecord.vehicle_id == vehicle_id,
            MaintenanceRecord.status != "جاهزة",
        )
    ).scalars().first()


# --------------------------------------------------------------------------- #
# Takmeel two-way sync (called from the takmeel route on save)
# --------------------------------------------------------------------------- #


def reconcile_takmeel_vehicles(db: Session, center: int | None, vehicles: list | None) -> None:
    """Reconcile maintenance records from the takmeel's vehicle states.

    Takmeel states map: جاهزة → resolve, عطلانة → عطلانة بالمقر, صيانة → في الصيانة.
    Does not commit (the caller commits)."""
    today = date.today()
    for v in vehicles or []:
        vid = v.get("id")
        state = v.get("state")
        fault = (v.get("fault") or "").strip()
        if vid is None:
            continue
        veh = db.get(Vehicle, vid)
        if veh is None or (center is not None and veh.center_id != center):
            continue
        active = _active_vehicle_record(db, vid)
        if state == "جاهزة":
            if active is not None:
                active.status = "جاهزة"
                active.resolved_at = today
            veh.status = "في الخدمة"
        elif state in ("عطلانة", "صيانة"):
            new_state = "عطلانة بالمقر" if state == "عطلانة" else "في الصيانة"
            veh.status = VEHICLE_STATUS_FOR[new_state]
            if active is not None:
                active.status = new_state
                if fault:
                    active.fault_type = fault
            else:
                db.add(
                    MaintenanceRecord(
                        center_id=center,
                        target_type="vehicle",
                        vehicle_id=vid,
                        item_label=f"{veh.type} — {veh.plate_number}",
                        fault_type=fault or "غير محدد",
                        status=new_state,
                        location="داخلي",
                        entered_at=today,
                    )
                )


# --------------------------------------------------------------------------- #
# CRUD
# --------------------------------------------------------------------------- #


@router.get("")
def list_maintenance(
    target_type: str | None = Query(default=None),
    active_only: bool = Query(default=True),
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    center = _read_center(db, actor, scope, center_id)
    stmt = select(MaintenanceRecord)
    if center is not None:
        stmt = stmt.where(MaintenanceRecord.center_id == center)
    if target_type is not None:
        stmt = stmt.where(MaintenanceRecord.target_type == target_type)
    if active_only:
        stmt = stmt.where(MaintenanceRecord.status != "جاهزة")
    # Oldest first → the longest-down items rise to the top.
    rows = db.execute(stmt.order_by(MaintenanceRecord.entered_at)).scalars().all()
    items = [_to_out(r) for r in rows]
    return {
        "data": ListResponse(
            items=items, total=len(items), page=1, page_size=len(items) or 1
        ).model_dump(mode="json")
    }


@router.get("/summary")
def summary(
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    center = _read_center(db, actor, scope, center_id)
    stmt = select(MaintenanceRecord).where(MaintenanceRecord.status != "جاهزة")
    if center is not None:
        stmt = stmt.where(MaintenanceRecord.center_id == center)
    rows = db.execute(stmt).scalars().all()

    def bucket(items):
        return {
            "broken_hq": sum(1 for r in items if r.status == "عطلانة بالمقر"),
            "in_repair": sum(1 for r in items if r.status == "في الصيانة"),
            "total": len(items),
        }

    by_type = {
        t: bucket([r for r in rows if r.target_type == t])
        for t in ("vehicle", "equipment", "building")
    }
    # The building is excluded from the في الصيانة / عطلانة بالمقر totals.
    non_building = [r for r in rows if r.target_type != "building"]
    return {"data": {**bucket(non_building), "by_type": by_type}}


@router.post("", status_code=status.HTTP_201_CREATED)
def create_maintenance(
    payload: MaintenanceCreate,
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    center = _write_center(db, actor, scope, center_id)
    entered = payload.entered_at or date.today()
    common = dict(
        fault_type=payload.fault_type,
        status=payload.status,
        location=payload.location,
        entered_at=entered,
        notes=payload.notes,
        center_id=center,
    )

    if payload.target_type == "vehicle":
        if payload.vehicle_id is None:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="اختر المركبة")
        veh = db.get(Vehicle, payload.vehicle_id)
        if veh is None or (center is not None and veh.center_id != center):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="المركبة غير موجودة")
        if _active_vehicle_record(db, veh.id) is not None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="للمركبة سجل صيانة نشط بالفعل")
        rec = MaintenanceRecord(
            target_type="vehicle",
            vehicle_id=veh.id,
            item_label=payload.item_label or f"{veh.type} — {veh.plate_number}",
            **common,
        )
        _apply_vehicle_status(veh, rec.status)
    elif payload.target_type == "equipment":
        if payload.equipment_id is None:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="اختر المعدة")
        eq = db.get(InventoryEquipment, payload.equipment_id)
        if eq is None or (center is not None and eq.center_id != center):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="المعدة غير موجودة")
        existing = db.execute(
            select(MaintenanceRecord).where(
                MaintenanceRecord.target_type == "equipment",
                MaintenanceRecord.equipment_id == eq.id,
                MaintenanceRecord.status != "جاهزة",
            )
        ).scalars().first()
        if existing is not None:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="للمعدة سجل صيانة نشط بالفعل")
        label = payload.item_label or (eq.catalog_item.name if eq.catalog_item else "معدة")
        rec = MaintenanceRecord(
            target_type="equipment", equipment_id=eq.id, item_label=label, **common
        )
        _apply_equipment_condition(eq, rec.status)
    else:  # building
        if not payload.item_label:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="أدخل اسم العنصر")
        # The building is excluded from the عطلانة بالمقر / في الصيانة distinction.
        rec = MaintenanceRecord(
            target_type="building",
            item_label=payload.item_label,
            **{**common, "status": "في الصيانة"},
        )

    db.add(rec)
    db.commit()
    db.refresh(rec)
    return {"data": _to_out(rec)}


@router.patch("/{rec_id}")
def update_maintenance(
    rec_id: int,
    payload: MaintenanceUpdate,
    db: Session = Depends(get_db),
    _actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    rec = db.get(MaintenanceRecord, rec_id)
    if rec is None or (scope is not None and rec.center_id != scope):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="السجل غير موجود")
    data = payload.model_dump(exclude_unset=True)
    for field, value in data.items():
        setattr(rec, field, value)
    if "status" in data:
        rec.resolved_at = date.today() if rec.status == "جاهزة" else None
        if rec.target_type == "vehicle" and rec.vehicle_id is not None:
            veh = db.get(Vehicle, rec.vehicle_id)
            if veh is not None:
                _apply_vehicle_status(veh, rec.status)
        elif rec.target_type == "equipment" and rec.equipment_id is not None:
            eq = db.get(InventoryEquipment, rec.equipment_id)
            if eq is not None:
                _apply_equipment_condition(eq, rec.status)
    db.commit()
    db.refresh(rec)
    return {"data": _to_out(rec)}


@router.delete("/{rec_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_maintenance(
    rec_id: int,
    db: Session = Depends(get_db),
    _actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> Response:
    rec = db.get(MaintenanceRecord, rec_id)
    if rec is None or (scope is not None and rec.center_id != scope):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="السجل غير موجود")
    db.delete(rec)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)
