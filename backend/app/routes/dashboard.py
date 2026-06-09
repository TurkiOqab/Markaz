from collections import defaultdict
from datetime import date, datetime, timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.db import get_db
from app.dependencies import get_center_scope, get_current_actor as get_current_chief
from app.models import (
    AirCylinder,
    BuildingMaintenance,
    CatalogItem,
    Certification,
    Chief,
    ConsumableItem,
    Employee,
    Incident,
    InventoryItem,
    MonthlyRating,
    Room,
    Vehicle,
    VehicleMaintenance,
)

# Below this many bar (= 40% of 300), an air cylinder needs refilling; weekly
# check is due after 7 days.
CYL_LOW = 120
CHECK_DUE_DAYS = 7

router = APIRouter(prefix="/api/dashboard", tags=["dashboard"])


def _group_count(rows, getter: str) -> dict[str, int]:
    buckets: dict[str, int] = defaultdict(int)
    for row in rows:
        buckets[getattr(row, getter)] += 1
    return dict(buckets)


@router.get("/stats")
def dashboard_stats(
    db: Session = Depends(get_db),
    _chief: Chief = Depends(get_current_chief),
    center: int | None = Depends(get_center_scope),
) -> dict:
    emp_stmt = select(Employee)
    veh_stmt = select(Vehicle)
    if center is not None:
        emp_stmt = emp_stmt.where(Employee.center_id == center)
        veh_stmt = veh_stmt.where(Vehicle.center_id == center)
    employees = db.execute(emp_stmt).scalars().all()
    vehicles = db.execute(veh_stmt).scalars().all()
    emp_ids = [e.id for e in employees]
    # Building data (rooms/inventory/maintenance) has no per-center owner yet, so
    # it stays global; employee/vehicle-derived stats are scoped to the center.
    rooms = db.execute(select(Room)).scalars().all()
    inventory = db.execute(select(InventoryItem)).scalars().all()

    low_stock = [
        {
            "id": i.id,
            "item_name": i.item_name,
            "quantity": i.quantity,
            "min_threshold": i.min_threshold,
        }
        for i in inventory
        if i.quantity < i.min_threshold
    ]

    open_vehicle = [
        m
        for m in db.execute(select(VehicleMaintenance)).scalars().all()
        if m.status in ("قيد التنفيذ", "مجدول")
    ]
    open_building = [
        m
        for m in db.execute(select(BuildingMaintenance)).scalars().all()
        if m.status in ("قيد التنفيذ", "مجدول")
    ]

    vmaints = db.execute(select(VehicleMaintenance)).scalars().all()
    bmaints = db.execute(select(BuildingMaintenance)).scalars().all()
    costs_by_month: dict[tuple[int, int], dict[str, float]] = defaultdict(
        lambda: {"vehicle": 0.0, "building": 0.0}
    )
    for m in vmaints:
        costs_by_month[(m.date.year, m.date.month)]["vehicle"] += float(m.cost)
    for m in bmaints:
        costs_by_month[(m.date.year, m.date.month)]["building"] += float(m.cost)
    monthly_costs = [
        {"year": y, "month": mo, "vehicle": v["vehicle"], "building": v["building"]}
        for (y, mo), v in sorted(costs_by_month.items())
    ]

    ratings = (
        db.execute(select(MonthlyRating).where(MonthlyRating.employee_id.in_(emp_ids))).scalars().all()
        if emp_ids
        else []
    )
    rating_bucket: dict[tuple[int, int], list[float]] = defaultdict(list)
    for r in ratings:
        total = (
            r.specialty_score + r.discipline_score + r.fitness_score + r.appearance_score
        )
        rating_bucket[(r.year, r.month)].append(float(total))
    monthly_avg = [
        {"year": y, "month": m, "average": round(sum(vs) / len(vs), 2)}
        for (y, m), vs in sorted(rating_bucket.items())
    ]

    vehicles_out = [
        {"id": v.id, "plate_number": v.plate_number, "status": v.status}
        for v in vehicles
        if v.status != "في الخدمة"
    ]

    today = date.today()
    cutoff = today + timedelta(days=60)
    certs = (
        db.execute(select(Certification).where(Certification.employee_id.in_(emp_ids))).scalars().all()
        if emp_ids
        else []
    )
    emp_by_id = {e.id: e.name for e in employees}
    expiring = [
        {
            "employee_id": c.employee_id,
            "employee_name": emp_by_id.get(c.employee_id, "—"),
            "cert_name": c.name,
            "expiry_date": c.expiry_date.isoformat(),
            "days_until": (c.expiry_date - today).days,
        }
        for c in certs
        if c.expiry_date is not None and today <= c.expiry_date <= cutoff
    ]
    expiring.sort(key=lambda c: c["days_until"])

    # ---- Inventory (per-center) attention items ----
    cons_stmt = select(ConsumableItem)
    cyl_stmt = select(AirCylinder)
    pending_stmt = select(Incident).where(Incident.consumption_reviewed.is_(False))
    if center is not None:
        cons_stmt = cons_stmt.where(ConsumableItem.center_id == center)
        cyl_stmt = cyl_stmt.where(AirCylinder.center_id == center)
        pending_stmt = pending_stmt.where(Incident.center_id == center)
    consumables = db.execute(cons_stmt).scalars().all()
    cylinders = db.execute(cyl_stmt).scalars().all()
    pending_incidents = db.execute(pending_stmt).scalars().all()

    cat_names = {c.id: c.name for c in db.execute(select(CatalogItem)).scalars().all()}
    low_consumables = [
        {
            "id": c.id,
            "item_name": cat_names.get(c.catalog_item_id, "—"),
            "quantity": c.quantity,
            "min_threshold": c.min_threshold,
        }
        for c in consumables
        if c.quantity < c.min_threshold
    ]
    cylinders_low = [
        {"id": c.id, "identifier": c.identifier, "pressure_bar": c.pressure_bar}
        for c in cylinders
        if c.pressure_bar < CYL_LOW
    ]
    now = datetime.utcnow()
    cylinder_check_due = any(
        c.last_checked_at is None or (now - c.last_checked_at).days >= CHECK_DUE_DAYS
        for c in cylinders
    )
    consumption_pending = [
        {"id": i.id, "type": i.type, "location": i.location}
        for i in pending_incidents
    ]

    return {
        "data": {
            "employees": {
                "total": len(employees),
                "by_shift": _group_count(employees, "shift"),
            },
            "vehicles": {
                "total": len(vehicles),
                "by_status": _group_count(vehicles, "status"),
            },
            "rooms": {
                "total": len(rooms),
                "by_status": _group_count(rooms, "status"),
            },
            "inventory": {
                "total": len(inventory),
                "low_stock": low_stock,
            },
            "maintenance": {
                "open_count": len(open_vehicle) + len(open_building),
                "monthly_costs": monthly_costs,
            },
            "ratings": {"monthly_average": monthly_avg},
            "attention": {
                "vehicles_out": vehicles_out,
                "expiring_certs": expiring,
                "low_stock": low_stock,
                "low_consumables": low_consumables,
                "cylinders_low": cylinders_low,
                "cylinder_check_due": cylinder_check_due,
                "consumption_pending": consumption_pending,
            },
        }
    }
