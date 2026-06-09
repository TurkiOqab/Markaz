"""Seed the unified item catalog and demo inventory for a test center.

Usage:
    python -m scripts.seed_catalog

Unlike scripts.seed (which wipes everything), this script is *additive and
idempotent*: it never deletes real data. The catalog is upserted by name, and
the demo inventory for the chosen test center is only inserted when that center
has none yet — so it is safe to run against the live database.
"""

from datetime import date, datetime, timedelta

from sqlalchemy import select

from app.db import SessionLocal
from app.models import (
    AirCylinder,
    AppUser,
    CatalogItem,
    ConsumableItem,
    Employee,
    Equipment,
    InventoryEquipment,
    MaintenanceRecord,
    Vehicle,
    VehicleEquipment,
)

# Trial catalog — admin manages the real one. (name, category, unit)
CATALOG: list[tuple[str, str, str]] = [
    # معدات
    ("خرطوم إطفاء", "معدة", "لفّة"),
    ("قاذف مياه", "معدة", "قطعة"),
    ("مفتاح هيدرنت", "معدة", "قطعة"),
    ("سلّم إنقاذ", "معدة", "قطعة"),
    ("مولّد كهربائي", "معدة", "قطعة"),
    ("منشار آلي", "معدة", "قطعة"),
    ("كاشف غازات", "معدة", "قطعة"),
    ("مروحة شفط الدخان", "معدة", "قطعة"),
    ("طفّاية حريق محمولة", "معدة", "قطعة"),
    # مواد استهلاكية
    ("رغوة الإطفاء", "مادة استهلاكية", "لتر"),
    ("ضمادات طبية", "مادة استهلاكية", "علبة"),
    ("قفازات طبية", "مادة استهلاكية", "علبة"),
    ("ماء معبأ", "مادة استهلاكية", "كرتون"),
    ("شريط تحذيري", "مادة استهلاكية", "لفّة"),
    ("بطاريات", "مادة استهلاكية", "علبة"),
    # معدات شخصية
    ("خوذة إطفاء", "معدة شخصية", "قطعة"),
    ("بدلة إطفاء", "معدة شخصية", "قطعة"),
    ("حذاء سلامة", "معدة شخصية", "زوج"),
    ("قفازات إطفاء", "معدة شخصية", "زوج"),
    ("قناع تنفس", "معدة شخصية", "قطعة"),
    ("نظارة واقية", "معدة شخصية", "قطعة"),
    # أسطوانات هواء
    ("أسطوانة هواء ٦ لتر", "أسطوانة هواء", "قطعة"),
    ("أسطوانة هواء ٩ لتر", "أسطوانة هواء", "قطعة"),
]

DEMO_CENTER_USERNAME = "injaz22"


def _upsert_catalog(session) -> dict[str, CatalogItem]:
    existing = {c.name: c for c in session.execute(select(CatalogItem)).scalars().all()}
    for name, category, unit in CATALOG:
        if name not in existing:
            item = CatalogItem(name=name, category=category, unit=unit, is_active=True)
            session.add(item)
            existing[name] = item
    session.flush()
    return existing


def _seed_demo(session, cat: dict[str, CatalogItem]) -> None:
    center = session.execute(
        select(AppUser).where(AppUser.username == DEMO_CENTER_USERNAME)
    ).scalars().first()
    if center is None:
        print(f"  (demo skipped: center {DEMO_CENTER_USERNAME} not found)")
        return
    cid = center.id

    # Warehouse + scrap equipment.
    has_equipment = session.execute(
        select(InventoryEquipment).where(InventoryEquipment.center_id == cid)
    ).scalars().first()
    if has_equipment is None:
        warehouse = [
            ("خرطوم إطفاء", 12, "جاهزة"),
            ("قاذف مياه", 4, "جاهزة"),
            ("كاشف غازات", 2, "تحتاج فحص"),
            ("مولّد كهربائي", 1, "جاهزة"),
            ("طفّاية حريق محمولة", 8, "جاهزة"),
        ]
        for name, qty, cond in warehouse:
            session.add(
                InventoryEquipment(
                    center_id=cid, catalog_item_id=cat[name].id,
                    location="المستودع", quantity=qty, condition=cond,
                )
            )
        scrap = [
            ("منشار آلي", 1, "تلف المحرك"),
            ("خرطوم إطفاء", 2, "تمزق غير قابل للإصلاح"),
        ]
        for name, qty, reason in scrap:
            session.add(
                InventoryEquipment(
                    center_id=cid, catalog_item_id=cat[name].id,
                    location="رجيع", quantity=qty, condition="معطّلة", scrap_reason=reason,
                )
            )
        print("  + warehouse/scrap equipment")

    # Consumables.
    has_cons = session.execute(
        select(ConsumableItem).where(ConsumableItem.center_id == cid)
    ).scalars().first()
    if has_cons is None:
        consumables = [
            ("رغوة الإطفاء", 8, 3),
            ("ضمادات طبية", 2, 5),   # below min -> red "اطلب توريد"
            ("ماء معبأ", 20, 10),
            ("قفازات طبية", 6, 4),
        ]
        for name, qty, mn in consumables:
            session.add(
                ConsumableItem(
                    center_id=cid, catalog_item_id=cat[name].id, quantity=qty, min_threshold=mn
                )
            )
        print("  + consumables")

    # Air cylinders.
    has_cyl = session.execute(
        select(AirCylinder).where(AirCylinder.center_id == cid)
    ).scalars().first()
    if has_cyl is None:
        last = datetime.utcnow() - timedelta(days=8)  # check overdue -> shows reminder
        # Pressure in bar (full scale 300 bar = 100%).
        for ident, bar in [("#1", 240), ("#2", 90), ("#3", 180), ("#4", 285)]:
            session.add(
                AirCylinder(
                    center_id=cid, identifier=ident, pressure_bar=bar, last_checked_at=last
                )
            )
        print("  + air cylinders")

    # Personal gear (catalog-linked) for the first few employees that have none.
    employees = session.execute(
        select(Employee).where(Employee.center_id == cid).order_by(Employee.id).limit(4)
    ).scalars().all()
    sizes = ["L", "M", "XL", "L"]
    conds = ["ممتاز", "جيد", "ممتاز", "متوسط"]
    for idx, emp in enumerate(employees):
        linked = any(e.catalog_item_id is not None for e in emp.equipment)
        if linked:
            continue
        for name in ("خوذة إطفاء", "بدلة إطفاء"):
            emp.equipment.append(
                Equipment(
                    item_name=cat[name].name, catalog_item_id=cat[name].id,
                    size=sizes[idx], condition=conds[idx], assigned_date=date.today(),
                )
            )
    if employees:
        print("  + personal gear")

    # Onboard gear (catalog-linked) for the first center vehicle that has none.
    vehicle = session.execute(
        select(Vehicle).where(Vehicle.center_id == cid).order_by(Vehicle.id)
    ).scalars().first()
    if vehicle is not None and not any(e.catalog_item_id is not None for e in vehicle.equipment):
        for name, qty, cond in [("خرطوم إطفاء", 2, "ممتاز"), ("قاذف مياه", 1, "جيد")]:
            vehicle.equipment.append(
                VehicleEquipment(
                    item_name=cat[name].name, catalog_item_id=cat[name].id,
                    quantity=qty, condition=cond,
                )
            )
        print("  + onboard vehicle gear")

    # Emergency maintenance demo (vehicles sync status; equipment syncs condition).
    has_maint = session.execute(
        select(MaintenanceRecord).where(MaintenanceRecord.center_id == cid)
    ).scalars().first()
    if has_maint is None:
        today = date.today()
        vlist = session.execute(
            select(Vehicle).where(Vehicle.center_id == cid).order_by(Vehicle.id).limit(2)
        ).scalars().all()
        if len(vlist) >= 1:
            v0 = vlist[0]
            session.add(MaintenanceRecord(
                center_id=cid, target_type="vehicle", vehicle_id=v0.id,
                item_label=f"{v0.type} — {v0.plate_number}", fault_type="نظام الفرامل",
                status="في الصيانة", location="خارجي", entered_at=today - timedelta(days=5),
            ))
            v0.status = "صيانة"
        if len(vlist) >= 2:
            v1 = vlist[1]
            session.add(MaintenanceRecord(
                center_id=cid, target_type="vehicle", vehicle_id=v1.id,
                item_label=f"{v1.type} — {v1.plate_number}", fault_type="مضخة المياه",
                status="عطلانة بالمقر", location="داخلي", entered_at=today - timedelta(days=2),
            ))
            v1.status = "خارج الخدمة"
        eq0 = session.execute(
            select(InventoryEquipment).where(InventoryEquipment.center_id == cid).order_by(InventoryEquipment.id)
        ).scalars().first()
        if eq0 is not None:
            session.add(MaintenanceRecord(
                center_id=cid, target_type="equipment", equipment_id=eq0.id,
                item_label=eq0.catalog_item.name if eq0.catalog_item else "معدة",
                fault_type="عطل كهربائي", status="عطلانة بالمقر", location="داخلي",
                entered_at=today - timedelta(days=1),
            ))
            eq0.condition = "معطّلة"
        session.add(MaintenanceRecord(
            center_id=cid, target_type="building", item_label="تكييف القاعة",
            fault_type="تسريب فريون", status="في الصيانة", location="خارجي",
            entered_at=today - timedelta(days=3),
        ))
        print("  + emergency maintenance")


def main() -> None:
    with SessionLocal() as session:
        cat = _upsert_catalog(session)
        _seed_demo(session, cat)
        session.commit()
    print("Catalog + demo inventory seeded.")


if __name__ == "__main__":
    main()
