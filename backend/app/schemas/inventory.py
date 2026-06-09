from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.common import (
    InventoryCondition,
    InventoryLocation,
    ItemCategory,
    OrmBase,
)

# ---------- Unified catalog (admin-managed) ----------


class CatalogItemBase(BaseModel):
    name: str = Field(min_length=1, max_length=200)
    category: ItemCategory
    unit: str = Field(default="قطعة", min_length=1, max_length=30)
    is_active: bool = True


class CatalogItemCreate(CatalogItemBase):
    pass


class CatalogItemUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=200)
    category: ItemCategory | None = None
    unit: str | None = Field(default=None, min_length=1, max_length=30)
    is_active: bool | None = None


class CatalogItemOut(OrmBase):
    id: int
    name: str
    category: ItemCategory
    unit: str
    is_active: bool


# ---------- Warehouse / scrap equipment ----------


class InventoryEquipmentCreate(BaseModel):
    catalog_item_id: int
    location: InventoryLocation = "المستودع"
    quantity: int = Field(default=0, ge=0)
    condition: InventoryCondition = "جاهزة"
    scrap_reason: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=500)


class InventoryEquipmentUpdate(BaseModel):
    catalog_item_id: int | None = None
    location: InventoryLocation | None = None
    quantity: int | None = Field(default=None, ge=0)
    condition: InventoryCondition | None = None
    scrap_reason: str | None = Field(default=None, max_length=300)
    notes: str | None = Field(default=None, max_length=500)


class InventoryEquipmentOut(OrmBase):
    id: int
    catalog_item_id: int
    location: InventoryLocation
    quantity: int
    condition: InventoryCondition
    scrap_reason: str | None = None
    notes: str | None = None
    # Flattened catalog fields (populated from the joined catalog row).
    item_name: str = ""
    unit: str = ""


# ---------- Consumables ----------


class ConsumableCreate(BaseModel):
    catalog_item_id: int
    quantity: int = Field(default=0, ge=0)
    min_threshold: int = Field(default=0, ge=0)
    notes: str | None = Field(default=None, max_length=500)


class ConsumableUpdate(BaseModel):
    catalog_item_id: int | None = None
    quantity: int | None = Field(default=None, ge=0)
    min_threshold: int | None = Field(default=None, ge=0)
    notes: str | None = Field(default=None, max_length=500)


class ConsumableOut(OrmBase):
    id: int
    catalog_item_id: int
    quantity: int
    min_threshold: int
    notes: str | None = None
    item_name: str = ""
    unit: str = ""


# ---------- Air cylinders ----------


# Air cylinders are measured in bar; full scale = 300 bar (= 100%).
FULL_BAR = 300


class AirCylinderCreate(BaseModel):
    identifier: str = Field(min_length=1, max_length=50)
    pressure_bar: int = Field(default=0, ge=0, le=FULL_BAR)
    # Location: a vehicle id (inside that vehicle) or None (warehouse).
    vehicle_id: int | None = None
    notes: str | None = Field(default=None, max_length=500)


class AirCylinderUpdate(BaseModel):
    identifier: str | None = Field(default=None, min_length=1, max_length=50)
    pressure_bar: int | None = Field(default=None, ge=0, le=FULL_BAR)
    vehicle_id: int | None = None
    notes: str | None = Field(default=None, max_length=500)


class AirCylinderOut(OrmBase):
    id: int
    identifier: str
    pressure_bar: int
    vehicle_id: int | None = None
    last_checked_at: datetime | None = None
    notes: str | None = None


class WeeklyCheckReading(BaseModel):
    cylinder_id: int
    pressure_bar: int = Field(ge=0, le=FULL_BAR)


class WeeklyCheckCreate(BaseModel):
    readings: list[WeeklyCheckReading] = Field(min_length=1)


# ---------- Incident-linked consumption ----------


class ConsumptionItemIn(BaseModel):
    catalog_item_id: int
    quantity_used: int = Field(ge=1)


class ConsumptionCreate(BaseModel):
    # Empty list = "no materials were consumed" (still marks the incident reviewed).
    items: list[ConsumptionItemIn] = []
    notes: str | None = Field(default=None, max_length=1000)


class IncidentConsumptionOut(OrmBase):
    id: int
    incident_id: int
    catalog_item_id: int
    quantity_used: int
    notes: str | None = None
    item_name: str = ""
    unit: str = ""
