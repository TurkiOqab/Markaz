from datetime import date
from typing import Any, Literal

from pydantic import BaseModel, Field

from app.schemas.common import OrmBase


class TakmeelUpsert(BaseModel):
    team: str = Field(min_length=1, max_length=20)
    status: Literal["sent", "approved"] = "sent"
    payload: dict[str, Any]


class TakmeelOut(OrmBase):
    id: int
    date: date
    team: str
    status: str
    payload: dict[str, Any]
