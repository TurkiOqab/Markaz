"""Emergency maintenance (الصيانة الطارئة) for vehicles, equipment and the building.

A single ``MaintenanceRecord`` is the source of truth for an active breakdown.
It is linked both ways:
- vehicles  → keeps ``Vehicle.status`` in sync (so the daily takmeel reflects it),
- equipment → keeps the linked ``InventoryEquipment.condition`` in sync (معطّلة/جاهزة).

Records are kept after resolution (status = جاهزة, ``resolved_at`` set) so each
item's recurring-fault history can be analysed later without a schema change.
"""

from datetime import date

from sqlalchemy import Date, ForeignKey, String, Text
from sqlalchemy.orm import Mapped, mapped_column

from app.models.base import Base, TimestampMixin


class MaintenanceRecord(Base, TimestampMixin):
    __tablename__ = "maintenance_records"

    id: Mapped[int] = mapped_column(primary_key=True)
    center_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    # "vehicle" | "equipment" | "building"
    target_type: Mapped[str] = mapped_column(String(20), nullable=False, index=True)
    # Set for vehicle records (FK vehicles) / equipment records (FK inventory_equipment).
    vehicle_id: Mapped[int | None] = mapped_column(
        ForeignKey("vehicles.id", ondelete="SET NULL"), nullable=True, index=True
    )
    equipment_id: Mapped[int | None] = mapped_column(
        ForeignKey("inventory_equipment.id", ondelete="SET NULL"), nullable=True, index=True
    )
    # Display name (denormalised for vehicles/equipment; free text for the building).
    item_label: Mapped[str] = mapped_column(String(200), nullable=False)
    fault_type: Mapped[str] = mapped_column(String(200), nullable=False)
    # "عطلانة بالمقر" | "في الصيانة" | "جاهزة"
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="عطلانة بالمقر")
    # "داخلي" (داخل المركز) | "خارجي" (ورشة خارجية)
    location: Mapped[str] = mapped_column(String(20), nullable=False, default="داخلي")
    # Day-counter start (date the item entered maintenance).
    entered_at: Mapped[date] = mapped_column(Date, nullable=False)
    resolved_at: Mapped[date | None] = mapped_column(Date, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
