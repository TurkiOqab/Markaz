from datetime import date
from typing import Literal

from pydantic import BaseModel, Field, model_validator

from app.schemas.common import OrmBase

LeaveType = Literal[
    "اعتيادية",
    "مرضية",
    "عرضية",
    "أبوة",
    "وفاة",
]

ANNUAL_QUOTA = 30


class LeaveCreate(BaseModel):
    type: LeaveType
    start_date: date
    end_date: date
    reason: str | None = Field(default=None, max_length=500)
    return_team_id: int | None = None

    @model_validator(mode="after")
    def _date_order(self) -> "LeaveCreate":
        if self.end_date < self.start_date:
            raise ValueError("تاريخ النهاية يجب أن يكون بعد تاريخ البداية")
        return self


class LeaveUpdate(BaseModel):
    type: LeaveType | None = None
    start_date: date | None = None
    end_date: date | None = None
    reason: str | None = Field(default=None, max_length=500)
    return_team_id: int | None = None

    @model_validator(mode="after")
    def _date_order(self) -> "LeaveUpdate":
        if (
            self.start_date is not None
            and self.end_date is not None
            and self.end_date < self.start_date
        ):
            raise ValueError("تاريخ النهاية يجب أن يكون بعد تاريخ البداية")
        return self


class LeaveOut(OrmBase):
    id: int
    employee_id: int
    employee_name: str | None = None
    type: str
    start_date: date
    end_date: date
    days: int
    reason: str | None = None
    return_team_id: int | None = None
    return_team_name: str | None = None
    original_team_id: int | None = None
    original_team_name: str | None = None
    report_path: str | None = None


class LeaveSummary(BaseModel):
    annual_quota: int = ANNUAL_QUOTA
    annual_used: int
    annual_remaining: int
    last_annual_leave: dict | None = None
    sick_days_this_year: int
    total_leaves_this_year: int


class LeavePriorityRow(BaseModel):
    employee_id: int
    name: str
    rank: str
    team_id: int | None = None
    team_name: str | None = None
    shift: str | None = None
    last_annual_leave_date: date | None = None
    days_since_last_leave: int | None = None
    annual_used: int
    annual_remaining: int


class SickReturnRow(BaseModel):
    leave_id: int
    employee_id: int
    employee_name: str
    end_date: date
    return_date: date
    original_team_id: int | None = None
    original_team_name: str | None = None
    return_team_id: int | None = None
    return_team_name: str | None = None
    suggested_return_team_id: int | None = None
    suggested_return_team_name: str | None = None
