from datetime import date

from pydantic import BaseModel, Field

from app.schemas.common import (
    BreakdownState,
    MaintenanceTarget,
    OrmBase,
    RepairLocation,
)


class MaintenanceCreate(BaseModel):
    target_type: MaintenanceTarget
    # For vehicle/equipment records (the linked item); None for building.
    vehicle_id: int | None = None
    equipment_id: int | None = None
    # Required for building; resolved from the linked item for vehicle/equipment.
    item_label: str | None = Field(default=None, max_length=200)
    fault_type: str = Field(min_length=1, max_length=200)
    status: BreakdownState = "عطلانة بالمقر"
    location: RepairLocation = "داخلي"
    # Day-counter start; defaults to today in the route.
    entered_at: date | None = None
    notes: str | None = Field(default=None, max_length=2000)


class MaintenanceUpdate(BaseModel):
    fault_type: str | None = Field(default=None, min_length=1, max_length=200)
    status: BreakdownState | None = None
    location: RepairLocation | None = None
    entered_at: date | None = None
    item_label: str | None = Field(default=None, max_length=200)
    notes: str | None = Field(default=None, max_length=2000)


class MaintenanceOut(OrmBase):
    id: int
    target_type: MaintenanceTarget
    vehicle_id: int | None = None
    equipment_id: int | None = None
    item_label: str
    fault_type: str
    status: BreakdownState
    location: RepairLocation
    entered_at: date
    resolved_at: date | None = None
    notes: str | None = None
    # Days since entering maintenance (computed in the route).
    days_since: int = 0
