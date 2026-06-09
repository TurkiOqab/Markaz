"""Schemas for the work-hours singleton (auto-routing of new reports)."""

from datetime import datetime

from pydantic import BaseModel, Field

from app.schemas.common import OrmBase


_HHMM = r"^([01]\d|2[0-3]):[0-5]\d$"


class WorkHoursUpdate(BaseModel):
    start_time: str = Field(pattern=_HHMM)
    end_time: str = Field(pattern=_HHMM)


class WorkHoursOut(OrmBase):
    id: int
    start_time: str
    end_time: str
    updated_at: datetime
