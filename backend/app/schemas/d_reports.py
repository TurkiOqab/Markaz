"""Schemas for د (district director) initial-report registration.

A report is just an Incident with status=غير مكتمل + extra metadata in
details JSON (movement/arrival/return times, who reported, routed-to role).
The center manager (إنجاز) or واجب completes the full incident details.
"""

from datetime import date, datetime

from pydantic import BaseModel, Field

from app.schemas.common import IncidentType, OrmBase


_HHMM = r"^([01]\d|2[0-3]):[0-5]\d$"


class DReportCreate(BaseModel):
    """Carries the full «إجراءات تلقي البلاغ» card (same shape as the إنجاز
    incident form's Section 1) plus the د-specific fields (center + 3 field
    times). Everything except center/type is optional — the receiving إنجاز
    (or واجب) completes whatever is missing later."""

    # د-specific
    center_id: int
    movement_time: str | None = Field(default=None, pattern=_HHMM)
    arrival_time: str | None = Field(default=None, pattern=_HHMM)
    return_time: str | None = Field(default=None, pattern=_HHMM)

    # Section 1 — top grid
    incident_type: IncidentType
    sub_type_code: str | None = Field(default=None, max_length=20)
    receiving_entity: str | None = Field(default=None, max_length=120)
    occurred_at: datetime | None = None   # when the event happened (default: report time)
    report_date_hijri: str | None = Field(default=None, max_length=20)

    # Section 1 — location block
    district: str = Field(min_length=1, max_length=120)
    city: str | None = Field(default=None, max_length=120)
    governorate: str | None = Field(default=None, max_length=120)
    location_center: str | None = Field(default=None, max_length=120)   # «المركز» as a location label
    main_street: str | None = Field(default=None, max_length=200)
    latitude: float | None = None
    longitude: float | None = None

    # Section 1 — reporter info
    reporter_name: str | None = Field(default=None, max_length=200)
    reporter_nationality: str | None = Field(default=None, max_length=80)
    reporter_age: str | None = Field(default=None, max_length=5)
    reporter_id: str | None = Field(default=None, max_length=50)
    reporter_workplace: str | None = Field(default=None, max_length=200)
    contact_method: str | None = Field(default=None, max_length=40)
    contact_phone: str | None = Field(default=None, max_length=30)

    # Section 1 — مضمون البلاغ
    description: str = Field(default="", max_length=2000)


class DReportOut(OrmBase):
    id: int
    center_id: int
    center_call_sign: str | None
    center_name: str | None
    incident_type: IncidentType
    district: str | None
    description: str
    occurred_at: datetime
    report_date: date
    report_time: str            # "HH:MM"
    movement_time: str | None
    arrival_time: str | None
    return_time: str | None
    team: str | None            # auto-resolved from today's takmeel
    routed_to_role: str         # "injaz" or "wajib"
    routed_to_label: str        # human label
    status: str                 # "غير مكتمل" / "مكتمل"
