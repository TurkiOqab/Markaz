"""leaves table + proxies.leave_id

Revision ID: 0018
Revises: 0017
Create Date: 2026-05-08 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0018"
down_revision: Union[str, Sequence[str], None] = "0017"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "leaves",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column(
            "employee_id",
            sa.Integer(),
            sa.ForeignKey("employees.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("type", sa.String(length=30), nullable=False),
        sa.Column("start_date", sa.Date(), nullable=False),
        sa.Column("end_date", sa.Date(), nullable=False),
        sa.Column("reason", sa.String(length=500), nullable=True),
        sa.Column(
            "return_team_id", sa.Integer(), sa.ForeignKey("teams.id"), nullable=True
        ),
        sa.Column(
            "original_team_id", sa.Integer(), sa.ForeignKey("teams.id"), nullable=True
        ),
        sa.Column(
            "created_at",
            sa.DateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(),
            server_default=sa.text("(CURRENT_TIMESTAMP)"),
            nullable=False,
        ),
    )
    op.create_index(
        "ix_leaves_employee_id_start_date",
        "leaves",
        ["employee_id", "start_date"],
        unique=False,
    )
    op.create_index(
        "ix_leaves_type_start_date",
        "leaves",
        ["type", "start_date"],
        unique=False,
    )

    with op.batch_alter_table("proxies") as batch:
        batch.add_column(sa.Column("leave_id", sa.Integer(), nullable=True))
        batch.create_foreign_key(
            "fk_proxies_leave_id", "leaves", ["leave_id"], ["id"]
        )


def downgrade() -> None:
    with op.batch_alter_table("proxies") as batch:
        batch.drop_constraint("fk_proxies_leave_id", type_="foreignkey")
        batch.drop_column("leave_id")

    op.drop_index("ix_leaves_type_start_date", table_name="leaves")
    op.drop_index("ix_leaves_employee_id_start_date", table_name="leaves")
    op.drop_table("leaves")
