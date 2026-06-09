"""Comprehensive inventory API for the إنجاز (center manager) role.

Layout:
- /catalog            unified item dictionary (read: any actor, write: admin only)
- /equipment          warehouse + scrap assets (center-scoped, triple-tracked)
- /consumables        consumable materials (center-scoped, qty + min)
- /cylinders          air cylinders (center-scoped, pressure) + /weekly-check
- /personal           personal gear grouped by type (read from Equipment)
- /vehicles           onboard gear grouped by vehicle (read from VehicleEquipment)
- /summary            hub card counts
- /consumption        incident-linked consumption (record + pending)

Per-center isolation mirrors the rest of the app: a logged-in إنجاز/كاشف is
scoped to its own id; the admin (and ربيع, for its centers) may pass ?center_id.
"""

from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import (
    actor_can_access_center,
    get_center_scope,
    get_current_actor,
    get_current_chief,
)
from app.models import (
    AirCylinder,
    AirCylinderCheck,
    AppUser,
    CatalogItem,
    Chief,
    ConsumableItem,
    Employee,
    Incident,
    IncidentConsumption,
    InventoryEquipment,
    Vehicle,
    VehicleEquipment,
)
from app.schemas.common import ListResponse
from app.schemas.inventory import (
    AirCylinderCreate,
    AirCylinderOut,
    AirCylinderUpdate,
    CatalogItemCreate,
    CatalogItemOut,
    CatalogItemUpdate,
    ConsumableCreate,
    ConsumableOut,
    ConsumableUpdate,
    ConsumptionCreate,
    IncidentConsumptionOut,
    InventoryEquipmentCreate,
    InventoryEquipmentOut,
    InventoryEquipmentUpdate,
    WeeklyCheckCreate,
)

router = APIRouter(prefix="/api/inventory", tags=["inventory"])

Actor = Chief | AppUser


# --------------------------------------------------------------------------- #
# Shared helpers
# --------------------------------------------------------------------------- #


def resolve_item_name(db: Session, catalog_item_id: int | None, item_name: str | None) -> str:
    """Resolve a stored item_name: from the catalog when an id is given,
    otherwise the supplied free text. Used by vehicle/employee equipment too."""
    if catalog_item_id is not None:
        cat = db.get(CatalogItem, catalog_item_id)
        if cat is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="الصنف غير موجود في القاعدة"
            )
        return cat.name
    if item_name:
        return item_name
    raise HTTPException(
        status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="اسم الصنف مطلوب"
    )


def _write_center(db: Session, actor: Actor, scope: int | None, center_id: int | None) -> int | None:
    """The center a write should be attributed to: an explicit, authorised
    ?center_id (admin/ربيع), else the actor's own scope."""
    if center_id is not None:
        if not actor_can_access_center(db, actor, center_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="غير مصرح بهذا المركز")
        return center_id
    return scope


def _read_center(db: Session, actor: Actor, scope: int | None, center_id: int | None) -> int | None:
    """The center to filter reads by, or None to read everything (admin)."""
    if center_id is not None:
        if not actor_can_access_center(db, actor, center_id):
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="غير مصرح بهذا المركز")
        return center_id
    return scope


def _catalog_map(db: Session, ids: set[int]) -> dict[int, CatalogItem]:
    if not ids:
        return {}
    rows = db.execute(select(CatalogItem).where(CatalogItem.id.in_(ids))).scalars().all()
    return {c.id: c for c in rows}


def _equipment_out(row: InventoryEquipment, cat: CatalogItem | None) -> InventoryEquipmentOut:
    out = InventoryEquipmentOut.model_validate(row)
    if cat is not None:
        out.item_name = cat.name
        out.unit = cat.unit
    return out


def _consumable_out(row: ConsumableItem, cat: CatalogItem | None) -> ConsumableOut:
    out = ConsumableOut.model_validate(row)
    if cat is not None:
        out.item_name = cat.name
        out.unit = cat.unit
    return out


def _wrap(items: list) -> dict:
    return {
        "data": ListResponse(
            items=items, total=len(items), page=1, page_size=len(items) or 1
        ).model_dump(mode="json")
    }


# --------------------------------------------------------------------------- #
# Unified catalog (read: any actor, write: admin only)
# --------------------------------------------------------------------------- #


@router.get("/catalog")
def list_catalog(
    category: str | None = Query(default=None),
    active_only: bool = Query(default=False),
    db: Session = Depends(get_db),
    _actor: Actor = Depends(get_current_actor),
) -> dict:
    stmt = select(CatalogItem)
    if category is not None:
        stmt = stmt.where(CatalogItem.category == category)
    if active_only:
        stmt = stmt.where(CatalogItem.is_active.is_(True))
    rows = db.execute(stmt.order_by(CatalogItem.category, CatalogItem.name)).scalars().all()
    items = [CatalogItemOut.model_validate(c).model_dump(mode="json") for c in rows]
    return _wrap(items)


@router.post("/catalog", status_code=status.HTTP_201_CREATED)
def create_catalog_item(
    payload: CatalogItemCreate,
    db: Session = Depends(get_db),
    _admin: Chief = Depends(get_current_chief),
) -> dict:
    existing = db.execute(
        select(CatalogItem).where(CatalogItem.name == payload.name)
    ).scalars().first()
    if existing is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="الصنف موجود مسبقاً")
    item = CatalogItem(**payload.model_dump())
    db.add(item)
    db.commit()
    db.refresh(item)
    return {"data": CatalogItemOut.model_validate(item).model_dump(mode="json")}


@router.patch("/catalog/{item_id}")
def update_catalog_item(
    item_id: int,
    payload: CatalogItemUpdate,
    db: Session = Depends(get_db),
    _admin: Chief = Depends(get_current_chief),
) -> dict:
    item = db.get(CatalogItem, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الصنف غير موجود")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, field, value)
    db.commit()
    db.refresh(item)
    return {"data": CatalogItemOut.model_validate(item).model_dump(mode="json")}


@router.delete("/catalog/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_catalog_item(
    item_id: int,
    db: Session = Depends(get_db),
    _admin: Chief = Depends(get_current_chief),
) -> Response:
    item = db.get(CatalogItem, item_id)
    if item is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الصنف غير موجود")
    db.delete(item)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --------------------------------------------------------------------------- #
# Warehouse / scrap equipment (center-scoped)
# --------------------------------------------------------------------------- #


def _get_equipment_or_404(db: Session, eq_id: int, center: int | None) -> InventoryEquipment:
    row = db.get(InventoryEquipment, eq_id)
    if row is None or (center is not None and row.center_id != center):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="العنصر غير موجود")
    return row


@router.get("/equipment")
def list_equipment(
    location: str | None = Query(default=None, description="المستودع or رجيع"),
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    center = _read_center(db, actor, scope, center_id)
    stmt = select(InventoryEquipment)
    if center is not None:
        stmt = stmt.where(InventoryEquipment.center_id == center)
    if location is not None:
        stmt = stmt.where(InventoryEquipment.location == location)
    rows = db.execute(stmt.order_by(InventoryEquipment.id)).scalars().all()
    cats = _catalog_map(db, {r.catalog_item_id for r in rows})
    items = [
        _equipment_out(r, cats.get(r.catalog_item_id)).model_dump(mode="json") for r in rows
    ]
    return _wrap(items)


@router.post("/equipment", status_code=status.HTTP_201_CREATED)
def create_equipment(
    payload: InventoryEquipmentCreate,
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    cat = db.get(CatalogItem, payload.catalog_item_id)
    if cat is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الصنف غير موجود في القاعدة")
    center = _write_center(db, actor, scope, center_id)
    row = InventoryEquipment(**payload.model_dump(), center_id=center)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"data": _equipment_out(row, cat).model_dump(mode="json")}


@router.patch("/equipment/{eq_id}")
def update_equipment(
    eq_id: int,
    payload: InventoryEquipmentUpdate,
    db: Session = Depends(get_db),
    _actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    row = _get_equipment_or_404(db, eq_id, scope)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
    db.commit()
    db.refresh(row)
    cat = db.get(CatalogItem, row.catalog_item_id)
    return {"data": _equipment_out(row, cat).model_dump(mode="json")}


@router.delete("/equipment/{eq_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_equipment(
    eq_id: int,
    db: Session = Depends(get_db),
    _actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> Response:
    row = _get_equipment_or_404(db, eq_id, scope)
    db.delete(row)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --------------------------------------------------------------------------- #
# Consumables (center-scoped)
# --------------------------------------------------------------------------- #


def _get_consumable_or_404(db: Session, cid: int, center: int | None) -> ConsumableItem:
    row = db.get(ConsumableItem, cid)
    if row is None or (center is not None and row.center_id != center):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="المادة غير موجودة")
    return row


@router.get("/consumables")
def list_consumables(
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    center = _read_center(db, actor, scope, center_id)
    stmt = select(ConsumableItem)
    if center is not None:
        stmt = stmt.where(ConsumableItem.center_id == center)
    rows = db.execute(stmt.order_by(ConsumableItem.id)).scalars().all()
    cats = _catalog_map(db, {r.catalog_item_id for r in rows})
    items = [
        _consumable_out(r, cats.get(r.catalog_item_id)).model_dump(mode="json") for r in rows
    ]
    return _wrap(items)


@router.post("/consumables", status_code=status.HTTP_201_CREATED)
def create_consumable(
    payload: ConsumableCreate,
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    cat = db.get(CatalogItem, payload.catalog_item_id)
    if cat is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الصنف غير موجود في القاعدة")
    center = _write_center(db, actor, scope, center_id)
    row = ConsumableItem(**payload.model_dump(), center_id=center)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"data": _consumable_out(row, cat).model_dump(mode="json")}


@router.patch("/consumables/{cid}")
def update_consumable(
    cid: int,
    payload: ConsumableUpdate,
    db: Session = Depends(get_db),
    _actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    row = _get_consumable_or_404(db, cid, scope)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(row, field, value)
    db.commit()
    db.refresh(row)
    cat = db.get(CatalogItem, row.catalog_item_id)
    return {"data": _consumable_out(row, cat).model_dump(mode="json")}


@router.delete("/consumables/{cid}", status_code=status.HTTP_204_NO_CONTENT)
def delete_consumable(
    cid: int,
    db: Session = Depends(get_db),
    _actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> Response:
    row = _get_consumable_or_404(db, cid, scope)
    db.delete(row)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


# --------------------------------------------------------------------------- #
# Air cylinders (center-scoped) + weekly pressure check
# --------------------------------------------------------------------------- #


def _get_cylinder_or_404(db: Session, cyl_id: int, center: int | None) -> AirCylinder:
    row = db.get(AirCylinder, cyl_id)
    if row is None or (center is not None and row.center_id != center):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الأسطوانة غير موجودة")
    return row


def _validate_cylinder_vehicle(db: Session, vehicle_id: int | None, center: int | None) -> None:
    """A cylinder's vehicle (if any) must belong to the same center."""
    if vehicle_id is None:
        return
    veh = db.get(Vehicle, vehicle_id)
    if veh is None or (center is not None and veh.center_id != center):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST, detail="المركبة غير صالحة لهذا المركز"
        )


@router.get("/cylinders")
def list_cylinders(
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    center = _read_center(db, actor, scope, center_id)
    stmt = select(AirCylinder)
    if center is not None:
        stmt = stmt.where(AirCylinder.center_id == center)
    rows = db.execute(stmt.order_by(AirCylinder.id)).scalars().all()
    items = [AirCylinderOut.model_validate(r).model_dump(mode="json") for r in rows]
    return _wrap(items)


@router.post("/cylinders", status_code=status.HTTP_201_CREATED)
def create_cylinder(
    payload: AirCylinderCreate,
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    center = _write_center(db, actor, scope, center_id)
    _validate_cylinder_vehicle(db, payload.vehicle_id, center)
    row = AirCylinder(**payload.model_dump(), center_id=center)
    db.add(row)
    db.commit()
    db.refresh(row)
    return {"data": AirCylinderOut.model_validate(row).model_dump(mode="json")}


@router.patch("/cylinders/{cyl_id}")
def update_cylinder(
    cyl_id: int,
    payload: AirCylinderUpdate,
    db: Session = Depends(get_db),
    _actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    row = _get_cylinder_or_404(db, cyl_id, scope)
    data = payload.model_dump(exclude_unset=True)
    if "vehicle_id" in data:
        _validate_cylinder_vehicle(db, data["vehicle_id"], row.center_id)
    for field, value in data.items():
        setattr(row, field, value)
    db.commit()
    db.refresh(row)
    return {"data": AirCylinderOut.model_validate(row).model_dump(mode="json")}


@router.delete("/cylinders/{cyl_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_cylinder(
    cyl_id: int,
    db: Session = Depends(get_db),
    _actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> Response:
    row = _get_cylinder_or_404(db, cyl_id, scope)
    db.delete(row)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/cylinders/weekly-check")
def weekly_check(
    payload: WeeklyCheckCreate,
    db: Session = Depends(get_db),
    _actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    """Record this week's pressure for each cylinder: updates the cylinder and
    appends a history reading (for readiness analysis later)."""
    now = datetime.utcnow()
    updated: list[dict] = []
    for reading in payload.readings:
        cyl = _get_cylinder_or_404(db, reading.cylinder_id, scope)
        cyl.pressure_bar = reading.pressure_bar
        cyl.last_checked_at = now
        db.add(
            AirCylinderCheck(
                cylinder_id=cyl.id, pressure_bar=reading.pressure_bar, checked_at=now
            )
        )
        updated.append(cyl.id)
    db.commit()
    rows = (
        db.execute(select(AirCylinder).where(AirCylinder.id.in_(updated)).order_by(AirCylinder.id))
        .scalars()
        .all()
    ) if updated else []
    items = [AirCylinderOut.model_validate(r).model_dump(mode="json") for r in rows]
    return _wrap(items)


# --------------------------------------------------------------------------- #
# Personal gear (grouped by type) — read from employee Equipment
# --------------------------------------------------------------------------- #


@router.get("/personal")
def personal_equipment(
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    from app.models import Equipment  # local import: avoids any load-order issue

    center = _read_center(db, actor, scope, center_id)
    emp_stmt = select(Employee)
    if center is not None:
        emp_stmt = emp_stmt.where(Employee.center_id == center)
    employees = {e.id: e for e in db.execute(emp_stmt).scalars().all()}
    if not employees:
        return _wrap([])
    rows = (
        db.execute(select(Equipment).where(Equipment.employee_id.in_(employees.keys())))
        .scalars()
        .all()
    )
    cats = _catalog_map(db, {r.catalog_item_id for r in rows if r.catalog_item_id})

    groups: dict[str, dict] = {}
    for r in rows:
        key = f"cat-{r.catalog_item_id}" if r.catalog_item_id else f"name-{r.item_name}"
        g = groups.get(key)
        if g is None:
            cat = cats.get(r.catalog_item_id) if r.catalog_item_id else None
            g = {
                "key": key,
                "catalog_item_id": r.catalog_item_id,
                "item_name": cat.name if cat else r.item_name,
                "unit": cat.unit if cat else "",
                "total_quantity": 0,
                "holders": [],
            }
            groups[key] = g
        emp = employees.get(r.employee_id)
        g["total_quantity"] += 1
        g["holders"].append(
            {
                "equipment_id": r.id,
                "employee_id": r.employee_id,
                "employee_name": emp.name if emp else "—",
                "condition": r.condition,
                "size": r.size,
                "serial_number": r.serial_number,
            }
        )
    items = sorted(groups.values(), key=lambda g: g["item_name"])
    return _wrap(items)


# --------------------------------------------------------------------------- #
# Onboard gear (grouped by vehicle) — read from VehicleEquipment
# --------------------------------------------------------------------------- #


@router.get("/vehicles")
def vehicle_equipment(
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    center = _read_center(db, actor, scope, center_id)
    veh_stmt = select(Vehicle)
    if center is not None:
        veh_stmt = veh_stmt.where(Vehicle.center_id == center)
    vehicles = db.execute(veh_stmt.order_by(Vehicle.id)).scalars().all()
    if not vehicles:
        return _wrap([])
    veh_ids = [v.id for v in vehicles]
    eq_rows = (
        db.execute(select(VehicleEquipment).where(VehicleEquipment.vehicle_id.in_(veh_ids)))
        .scalars()
        .all()
    )
    by_vehicle: dict[int, list[dict]] = {}
    for e in eq_rows:
        by_vehicle.setdefault(e.vehicle_id, []).append(
            {
                "id": e.id,
                "item_name": e.item_name,
                "catalog_item_id": e.catalog_item_id,
                "quantity": e.quantity,
                "condition": e.condition,
            }
        )
    # Air cylinders assigned to these vehicles also appear under each vehicle.
    cyl_rows = (
        db.execute(select(AirCylinder).where(AirCylinder.vehicle_id.in_(veh_ids)))
        .scalars()
        .all()
    )
    cyl_by_vehicle: dict[int, list[dict]] = {}
    for c in cyl_rows:
        cyl_by_vehicle.setdefault(c.vehicle_id, []).append(
            {"id": c.id, "identifier": c.identifier, "pressure_bar": c.pressure_bar}
        )
    items = [
        {
            "id": v.id,
            "type": v.type,
            "plate_number": v.plate_number,
            "status": v.status,
            "equipment": by_vehicle.get(v.id, []),
            "cylinders": cyl_by_vehicle.get(v.id, []),
        }
        for v in vehicles
    ]
    return _wrap(items)


# --------------------------------------------------------------------------- #
# Hub summary
# --------------------------------------------------------------------------- #

CYL_LOW = 120  # below this many bar (= 40% of 300), a cylinder needs refilling


@router.get("/summary")
def summary(
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    from app.models import Equipment

    center = _read_center(db, actor, scope, center_id)

    def _eq(stmt):
        if center is not None:
            stmt = stmt.where(InventoryEquipment.center_id == center)
        return db.execute(stmt).scalars().all()

    warehouse = _eq(select(InventoryEquipment).where(InventoryEquipment.location == "المستودع"))
    scrap = _eq(select(InventoryEquipment).where(InventoryEquipment.location == "رجيع"))

    cons_stmt = select(ConsumableItem)
    if center is not None:
        cons_stmt = cons_stmt.where(ConsumableItem.center_id == center)
    consumables = db.execute(cons_stmt).scalars().all()

    cyl_stmt = select(AirCylinder)
    if center is not None:
        cyl_stmt = cyl_stmt.where(AirCylinder.center_id == center)
    cylinders = db.execute(cyl_stmt).scalars().all()

    emp_stmt = select(Employee)
    if center is not None:
        emp_stmt = emp_stmt.where(Employee.center_id == center)
    emp_ids = [e.id for e in db.execute(emp_stmt).scalars().all()]
    personal_count = 0
    if emp_ids:
        personal_count = len(
            db.execute(select(Equipment).where(Equipment.employee_id.in_(emp_ids))).scalars().all()
        )

    veh_stmt = select(Vehicle)
    if center is not None:
        veh_stmt = veh_stmt.where(Vehicle.center_id == center)
    veh_ids = [v.id for v in db.execute(veh_stmt).scalars().all()]
    vehicle_eq_count = 0
    if veh_ids:
        vehicle_eq_count = len(
            db.execute(
                select(VehicleEquipment).where(VehicleEquipment.vehicle_id.in_(veh_ids))
            ).scalars().all()
        )

    inc_stmt = select(Incident).where(Incident.consumption_reviewed.is_(False))
    if center is not None:
        inc_stmt = inc_stmt.where(Incident.center_id == center)
    pending = len(db.execute(inc_stmt).scalars().all())

    return {
        "data": {
            "warehouse": {"items": len(warehouse), "quantity": sum(r.quantity for r in warehouse)},
            "scrap": {"items": len(scrap), "quantity": sum(r.quantity for r in scrap)},
            "vehicles": {"equipment_items": vehicle_eq_count},
            "personal": {"items": personal_count},
            "consumables": {
                "items": len(consumables),
                "low": sum(1 for c in consumables if c.quantity < c.min_threshold),
            },
            "cylinders": {
                "count": len(cylinders),
                "low": sum(1 for c in cylinders if c.pressure_bar < CYL_LOW),
            },
            "consumption_pending": pending,
        }
    }


# --------------------------------------------------------------------------- #
# Incident-linked consumption
# --------------------------------------------------------------------------- #


@router.get("/consumption/pending")
def pending_consumption(
    center_id: int | None = Query(default=None),
    db: Session = Depends(get_db),
    actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    """Incidents whose materials consumption hasn't been recorded/dismissed yet —
    so the program chases consumption rather than waiting for it."""
    center = _read_center(db, actor, scope, center_id)
    stmt = select(Incident).where(Incident.consumption_reviewed.is_(False))
    if center is not None:
        stmt = stmt.where(Incident.center_id == center)
    rows = db.execute(stmt.order_by(Incident.occurred_at.desc())).scalars().all()
    items = [
        {
            "id": i.id,
            "type": i.type,
            "severity": i.severity,
            "location": i.location,
            "occurred_at": i.occurred_at.isoformat(),
        }
        for i in rows
    ]
    return _wrap(items)


@router.get("/incidents/{incident_id}/consumption")
def list_incident_consumption(
    incident_id: int,
    db: Session = Depends(get_db),
    _actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    inc = db.get(Incident, incident_id)
    if inc is None or (scope is not None and inc.center_id != scope):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الحادث غير موجود")
    rows = (
        db.execute(
            select(IncidentConsumption).where(IncidentConsumption.incident_id == incident_id)
        )
        .scalars()
        .all()
    )
    cats = _catalog_map(db, {r.catalog_item_id for r in rows})
    items = []
    for r in rows:
        out = IncidentConsumptionOut.model_validate(r)
        cat = cats.get(r.catalog_item_id)
        if cat is not None:
            out.item_name = cat.name
            out.unit = cat.unit
        items.append(out.model_dump(mode="json"))
    return {"data": {"reviewed": inc.consumption_reviewed, "items": items}}


@router.post("/incidents/{incident_id}/consumption")
def record_incident_consumption(
    incident_id: int,
    payload: ConsumptionCreate,
    db: Session = Depends(get_db),
    _actor: Actor = Depends(get_current_actor),
    scope: int | None = Depends(get_center_scope),
) -> dict:
    """Record materials consumed during an incident (decrements stock) and mark
    the incident reviewed. An empty items list = "no materials consumed"."""
    inc = db.get(Incident, incident_id)
    if inc is None or (scope is not None and inc.center_id != scope):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="الحادث غير موجود")

    for item in payload.items:
        cat = db.get(CatalogItem, item.catalog_item_id)
        if cat is None:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="الصنف غير موجود في القاعدة"
            )
        db.add(
            IncidentConsumption(
                incident_id=incident_id,
                center_id=inc.center_id,
                catalog_item_id=item.catalog_item_id,
                quantity_used=item.quantity_used,
                notes=payload.notes,
            )
        )
        # Decrement the matching consumable stock in the same center, if tracked.
        cons_stmt = select(ConsumableItem).where(
            ConsumableItem.catalog_item_id == item.catalog_item_id
        )
        if inc.center_id is not None:
            cons_stmt = cons_stmt.where(ConsumableItem.center_id == inc.center_id)
        else:
            cons_stmt = cons_stmt.where(ConsumableItem.center_id.is_(None))
        cons = db.execute(cons_stmt).scalars().first()
        if cons is not None:
            cons.quantity = max(0, cons.quantity - item.quantity_used)

    inc.consumption_reviewed = True
    db.commit()
    return {"data": {"incident_id": incident_id, "reviewed": True, "recorded": len(payload.items)}}
