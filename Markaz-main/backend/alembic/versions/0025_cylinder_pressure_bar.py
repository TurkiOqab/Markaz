"""air cylinders: track pressure in bar (full scale 300) instead of percent

Revision ID: 0025
Revises: 0024
Create Date: 2026-05-25 12:00:00.000000

"""
from typing import Sequence, Union

from alembic import op


revision: str = '0025'
down_revision: Union[str, Sequence[str], None] = '0024'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Rename the column and convert existing percent values to bar (100% = 300 bar).
    op.execute("ALTER TABLE air_cylinders RENAME COLUMN pressure_percent TO pressure_bar")
    op.execute("UPDATE air_cylinders SET pressure_bar = pressure_bar * 3")
    op.execute("ALTER TABLE air_cylinder_checks RENAME COLUMN pressure_percent TO pressure_bar")
    op.execute("UPDATE air_cylinder_checks SET pressure_bar = pressure_bar * 3")


def downgrade() -> None:
    op.execute("UPDATE air_cylinder_checks SET pressure_bar = pressure_bar / 3")
    op.execute("ALTER TABLE air_cylinder_checks RENAME COLUMN pressure_bar TO pressure_percent")
    op.execute("UPDATE air_cylinders SET pressure_bar = pressure_bar / 3")
    op.execute("ALTER TABLE air_cylinders RENAME COLUMN pressure_bar TO pressure_percent")
