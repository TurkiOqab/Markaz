"""incident types v2: rename حريق -> إطفاء, drop أخرى

Revision ID: 0028
Revises: 0027
Create Date: 2026-05-26 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op


revision: str = '0028'
down_revision: Union[str, Sequence[str], None] = '0027'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Rename old "حريق" rows to the new official category name "إطفاء"
    # (firefighting service category, matches the new dropdown).
    op.execute("UPDATE incidents SET type = 'إطفاء' WHERE type = 'حريق'")
    # "أخرى" is no longer a valid incident type — delete those records per the
    # user's instruction (no destination category fits them).
    op.execute("DELETE FROM incidents WHERE type = 'أخرى'")


def downgrade() -> None:
    op.execute("UPDATE incidents SET type = 'حريق' WHERE type = 'إطفاء'")
