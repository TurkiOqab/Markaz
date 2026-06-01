"""per-center isolation: center_id on employees/vehicles/incidents/drills

Revision ID: 0021
Revises: 0020
Create Date: 2026-05-24 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0021'
down_revision: Union[str, Sequence[str], None] = '0020'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None

_TABLES = ("employees", "vehicles", "incidents", "drills")


def upgrade() -> None:
    # Plain ADD COLUMN (no table recreate) — these tables are referenced by FKs,
    # so a batch recreate would fail under SQLite. center_id is a plain indexed
    # int (no DB-level FK needed; filtering happens in the app layer).
    for table in _TABLES:
        op.add_column(table, sa.Column("center_id", sa.Integer(), nullable=True))
        op.create_index(f"ix_{table}_center_id", table, ["center_id"])


def downgrade() -> None:
    for table in _TABLES:
        op.drop_index(f"ix_{table}_center_id", table_name=table)
        op.drop_column(table, "center_id")
