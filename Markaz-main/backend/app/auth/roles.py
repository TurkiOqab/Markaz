"""Role metadata for the hierarchical user system (admin-managed app users).

Eight roles. Five are "numbered" (a single number ties a whole idara together:
sahr/reb/waj/d sharing number 9 = the same administration). Three are
independent and have no number (enad/ghazy/tadrib). Centers (injaz) have their
own independent numbers and are linked to a rabea manually, not by number.
"""

from typing import TypedDict


class RoleMeta(TypedDict):
    label: str
    prefix: str
    numbered: bool


# Internal role key -> metadata. ``prefix`` builds the auto-generated username.
ROLE_META: dict[str, RoleMeta] = {
    "injaz": {"label": "إنجاز", "prefix": "injaz", "numbered": True},
    # كاشف: same experience as إنجاز, different name + username prefix.
    "kashef": {"label": "كاشف", "prefix": "kshf", "numbered": True},
    "rabea": {"label": "ربيع", "prefix": "reb", "numbered": True},
    "sahr": {"label": "ساهر", "prefix": "sahr", "numbered": True},
    "wajib": {"label": "واجب", "prefix": "waj", "numbered": True},
    "daal": {"label": "د/أ", "prefix": "d", "numbered": True},
    "enad": {"label": "عناد", "prefix": "enad", "numbered": False},
    "ghazy": {"label": "غازي", "prefix": "ghazy", "numbered": False},
    "tadrib": {"label": "تدريب", "prefix": "tadrib", "numbered": False},
}

ROLE_KEYS = tuple(ROLE_META.keys())


def role_label(role: str) -> str:
    meta = ROLE_META.get(role)
    return meta["label"] if meta else role


def is_numbered(role: str) -> bool:
    meta = ROLE_META.get(role)
    return bool(meta and meta["numbered"])


def make_username(role: str, number: int | None) -> str:
    """Auto-generate the username: numbered roles append the number (reb9),
    independent roles use the bare prefix (enad)."""
    meta = ROLE_META[role]
    if meta["numbered"]:
        return f"{meta['prefix']}{number}"
    return meta["prefix"]
