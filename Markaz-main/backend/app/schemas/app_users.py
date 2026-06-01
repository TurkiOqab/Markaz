from typing import Literal

from pydantic import BaseModel, Field

from app.auth.roles import ROLE_KEYS

RoleLiteral = Literal[
    "injaz", "kashef", "rabea", "sahr", "wajib", "daal", "enad", "ghazy", "tadrib"
]


class AppUserCreate(BaseModel):
    role: RoleLiteral
    number: int | None = Field(default=None, ge=1, le=9999)
    display_name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=4, max_length=200)
    # إنجاز/كاشف only — shown on the welcome screen / lists.
    call_sign: str | None = Field(default=None, max_length=60)
    center_name: str | None = Field(default=None, max_length=120)
    # إنجاز center -> its ربيع (optional, linked later if omitted).
    rabea_user_id: int | None = None
    # ربيع -> its centers (إنجاز user ids). Sets those centers' rabea_user_id.
    center_ids: list[int] = Field(default_factory=list)
    # إنجاز center -> its د (district director) — independent of ربيع.
    d_user_id: int | None = None
    # د -> its centers (إنجاز user ids). Sets those centers' d_user_id.
    d_center_ids: list[int] = Field(default_factory=list)


class AppUserUpdate(BaseModel):
    number: int | None = Field(default=None, ge=1, le=9999)
    display_name: str | None = Field(default=None, min_length=1, max_length=120)
    # New password (optional — only changed when provided).
    password: str | None = Field(default=None, min_length=4, max_length=200)
    call_sign: str | None = Field(default=None, max_length=60)
    center_name: str | None = Field(default=None, max_length=120)
    rabea_user_id: int | None = None
    center_ids: list[int] | None = None
    d_user_id: int | None = None
    d_center_ids: list[int] | None = None


class CenterRef(BaseModel):
    id: int
    username: str
    call_sign: str | None
    center_name: str | None


class AppUserOut(BaseModel):
    id: int
    username: str
    role: str
    role_label: str
    number: int | None
    display_name: str
    call_sign: str | None
    center_name: str | None
    rabea_user_id: int | None
    rabea_username: str | None
    center_ids: list[int]
    center_usernames: list[str]
    # Centers (for a ربيع) with their call sign + center name, for rich display.
    centers: list[CenterRef] = Field(default_factory=list)
    # Parallel د linkage.
    d_user_id: int | None = None
    d_username: str | None = None
    d_center_ids: list[int] = Field(default_factory=list)
    d_centers: list[CenterRef] = Field(default_factory=list)


assert set(ROLE_KEYS) == set(RoleLiteral.__args__)  # keep schema and metadata in sync
