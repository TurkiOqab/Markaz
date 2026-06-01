"""Comprehensive inventory models for the إنجاز (center manager) inventory system.

Everything an inventory row references comes from a single admin-managed
catalog (``catalog_items``) — there is no free-text item naming. The catalog's
``category`` decides how the item is tracked:

- معدة            → asset, tracked by quantity + condition + location
- مادة استهلاكية  → consumable, tracked by quantity + min threshold
- معدة شخصية      → personal asset, distributed to employees (existing Equipment)
- أسطوانة هواء    → air cylinder, tracked by pressure

The data is intentionally normalised (catalog FK, per-row history for cylinders,
incident-linked consumption) so consumption rates, fault history and cylinder
readiness can be analysed later without a schema change.
"""

from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin


class CatalogItem(Base, TimestampMixin):
    """The unified, admin-managed item dictionary. Global (no center)."""

    __tablename__ = "catalog_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    name: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    # معدة / مادة استهلاكية / معدة شخصية / أسطوانة هواء
    category: Mapped[str] = mapped_column(String(30), nullable=False, index=True)
    unit: Mapped[str] = mapped_column(String(30), nullable=False, default="قطعة")
    is_active: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)


class InventoryEquipment(Base, TimestampMixin):
    """An equipment asset held in a center's warehouse (المستودع) or scrap (رجيع).

    Triple-tracked: quantity + condition + location. Scrap rows are damaged
    items awaiting transfer out (not linked to any transfer order)."""

    __tablename__ = "inventory_equipment"

    id: Mapped[int] = mapped_column(primary_key=True)
    center_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    catalog_item_id: Mapped[int] = mapped_column(
        ForeignKey("catalog_items.id"), nullable=False, index=True
    )
    # "المستودع" or "رجيع"
    location: Mapped[str] = mapped_column(String(20), nullable=False, default="المستودع")
    quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # "جاهزة" / "تحتاج فحص" / "معطّلة"
    condition: Mapped[str] = mapped_column(String(20), nullable=False, default="جاهزة")
    scrap_reason: Mapped[str | None] = mapped_column(String(300), nullable=True)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)

    catalog_item: Mapped[CatalogItem] = relationship()


class ConsumableItem(Base, TimestampMixin):
    """A consumable material held by a center, tracked by quantity + minimum."""

    __tablename__ = "consumable_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    center_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    catalog_item_id: Mapped[int] = mapped_column(
        ForeignKey("catalog_items.id"), nullable=False, index=True
    )
    quantity: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    min_threshold: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)

    catalog_item: Mapped[CatalogItem] = relationship()


class AirCylinder(Base, TimestampMixin):
    """A breathing-air cylinder, tracked by pressure in bar (full scale = 300 bar)."""

    __tablename__ = "air_cylinders"

    id: Mapped[int] = mapped_column(primary_key=True)
    center_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    identifier: Mapped[str] = mapped_column(String(50), nullable=False)
    pressure_bar: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    # Where the cylinder sits: NULL = warehouse (المستودع); set = inside that vehicle.
    vehicle_id: Mapped[int | None] = mapped_column(
        ForeignKey("vehicles.id", ondelete="SET NULL"), nullable=True, index=True
    )
    last_checked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    notes: Mapped[str | None] = mapped_column(String(500), nullable=True)

    checks: Mapped[list["AirCylinderCheck"]] = relationship(
        back_populates="cylinder", cascade="all, delete-orphan"
    )


class AirCylinderCheck(Base, TimestampMixin):
    """One weekly pressure reading for a cylinder (kept for readiness history)."""

    __tablename__ = "air_cylinder_checks"

    id: Mapped[int] = mapped_column(primary_key=True)
    cylinder_id: Mapped[int] = mapped_column(
        ForeignKey("air_cylinders.id", ondelete="CASCADE"), nullable=False, index=True
    )
    pressure_bar: Mapped[int] = mapped_column(Integer, nullable=False)
    checked_at: Mapped[datetime] = mapped_column(DateTime, nullable=False)

    cylinder: Mapped[AirCylinder] = relationship(back_populates="checks")


class IncidentConsumption(Base, TimestampMixin):
    """A consumable quantity used during an incident (decrements the stock).

    Kept as its own table so per-material consumption rates can be derived per
    incident later."""

    __tablename__ = "incident_consumption"

    id: Mapped[int] = mapped_column(primary_key=True)
    incident_id: Mapped[int] = mapped_column(
        ForeignKey("incidents.id", ondelete="CASCADE"), nullable=False, index=True
    )
    center_id: Mapped[int | None] = mapped_column(
        ForeignKey("app_users.id", ondelete="SET NULL"), nullable=True, index=True
    )
    catalog_item_id: Mapped[int] = mapped_column(
        ForeignKey("catalog_items.id"), nullable=False, index=True
    )
    quantity_used: Mapped[int] = mapped_column(Integer, nullable=False)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)

    catalog_item: Mapped[CatalogItem] = relationship()
