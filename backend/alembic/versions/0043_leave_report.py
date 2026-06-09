"""leaves.report_path for sick-leave attachments

Revision ID: 0043
Revises: 0042
Create Date: 2026-05-08 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0043"
down_revision: Union[str, Sequence[str], None] = "0042"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table("leaves") as batch:
        batch.add_column(sa.Column("report_path", sa.String(length=500), nullable=True))


def downgrade() -> None:
    with op.batch_alter_table("leaves") as batch:
        batch.drop_column("report_path")
