import json
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field, field_serializer, field_validator

from app.schemas.common import IncidentSeverity, OrmBase


# Free-form details — frontend manages the structure of the long form.
DetailsDict = dict[str, Any]


class IncidentBase(BaseModel):
    occurred_at: datetime
    type: str = Field(min_length=1, max_length=30)
    severity: IncidentSeverity = "متوسط"
    location: str = Field(min_length=1, max_length=300)
    description: str = Field(min_length=1, max_length=5000)
    response_minutes: int | None = Field(default=None, ge=0, le=10000)
    duration_minutes: int | None = Field(default=None, ge=0, le=100000)
    personnel_count: int | None = Field(default=None, ge=0, le=1000)
    vehicles_dispatched: str | None = Field(default=None, max_length=500)
    outcome: str | None = Field(default=None, max_length=300)
    reporter_name: str | None = Field(default=None, max_length=200)
    notes: str | None = Field(default=None, max_length=5000)
    status: str = Field(default="غير مكتمل", max_length=20)
    details: DetailsDict | None = None
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class IncidentCreate(IncidentBase):
    pass


class IncidentUpdate(BaseModel):
    occurred_at: datetime | None = None
    type: str | None = Field(default=None, min_length=1, max_length=30)
    severity: IncidentSeverity | None = None
    location: str | None = Field(default=None, min_length=1, max_length=300)
    description: str | None = Field(default=None, min_length=1, max_length=5000)
    response_minutes: int | None = Field(default=None, ge=0, le=10000)
    duration_minutes: int | None = Field(default=None, ge=0, le=100000)
    personnel_count: int | None = Field(default=None, ge=0, le=1000)
    vehicles_dispatched: str | None = Field(default=None, max_length=500)
    outcome: str | None = Field(default=None, max_length=300)
    reporter_name: str | None = Field(default=None, max_length=200)
    notes: str | None = Field(default=None, max_length=5000)
    status: str | None = Field(default=None, max_length=20)
    details: DetailsDict | None = None
    latitude: float | None = Field(default=None, ge=-90, le=90)
    longitude: float | None = Field(default=None, ge=-180, le=180)


class IncidentOut(OrmBase):
    id: int
    center_id: int | None = None
    occurred_at: datetime
    type: str
    severity: str
    location: str
    description: str
    response_minutes: int | None = None
    duration_minutes: int | None = None
    personnel_count: int | None = None
    vehicles_dispatched: str | None = None
    outcome: str | None = None
    reporter_name: str | None = None
    notes: str | None = None
    status: str = "غير مكتمل"
    details: DetailsDict | None = None
    latitude: float | None = None
    longitude: float | None = None
    approved_by_id: int | None = None
    approved_at: datetime | None = None

    @field_validator("details", mode="before")
    @classmethod
    def _parse_details(cls, v):  # noqa: ANN001
        # ORM stores details as a JSON-encoded string; decode on read.
        if isinstance(v, str):
            if not v:
                return None
            try:
                return json.loads(v)
            except json.JSONDecodeError:
                return None
        return v

    @field_serializer("details")
    def _ser_details(self, v: DetailsDict | None) -> DetailsDict | None:
        return v


# ---------- Hierarchical summary (home card + ربيع incidents indicator) ----------


class IncidentTopOut(BaseModel):
    id: int
    type: str
    severity: str
    location: str
    center_id: int | None = None
    center_label: str | None = None
    occurred_at: datetime


class IncidentCountRow(BaseModel):
    """A labelled count bucket (by type, or by center)."""
    key: str
    label: str
    count: int
    center_id: int | None = None


class IncidentsSummary(BaseModel):
    """Roll-up of the actor's accessible incidents for the home card + indicator.

    Scoped by accessible_center_ids — إنجاز sees its own, ربيع its centers,
    غازي the region. `scope_centers` is how many centers fed the numbers.
    """
    last_24h: int
    needs_followup: int
    week_total: int
    prev_week_total: int
    delta: int
    delta_pct: float | None
    avg_response_minutes: float | None
    by_type: list[IncidentCountRow]
    by_center: list[IncidentCountRow]
    top: IncidentTopOut | None = None
    scope_centers: int
