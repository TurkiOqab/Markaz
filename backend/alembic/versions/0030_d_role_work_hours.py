"""d role linkage + work-hours singleton settings

Revision ID: 0030
Revises: 0029
Create Date: 2026-05-27 12:00:00.000000

Adds:
- app_users.d_user_id  (center -> its supervising د, parallel to rabea_user_id)
- work_hours_settings   (singleton; routes new reports to injaz vs wajib)
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0030'
down_revision: Union[str, Sequence[str], None] = '0029'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # SQLite can't ALTER ADD with an inline FK — the FK lives in the ORM model.
    with op.batch_alter_table('app_users') as batch:
        batch.add_column(sa.Column('d_user_id', sa.Integer(), nullable=True))

    op.create_table(
        'work_hours_settings',
        sa.Column('id', sa.Integer(), nullable=False),
        # "HH:MM" strings — simple, locale-agnostic, easy to display and edit.
        sa.Column('start_time', sa.String(length=5), nullable=False, server_default='08:00'),
        sa.Column('end_time', sa.String(length=5), nullable=False, server_default='16:00'),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    # Singleton row — detector and UI both read id=1.
    op.execute(
        "INSERT INTO work_hours_settings (id, start_time, end_time) VALUES (1, '08:00', '16:00')"
    )


def downgrade() -> None:
    op.drop_table('work_hours_settings')
    with op.batch_alter_table('app_users') as batch:
        batch.drop_column('d_user_id')
