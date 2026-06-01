"""indicator placement — where on the dashboard it renders

Revision ID: 0040
Revises: 0039
Create Date: 2026-05-28 14:00:00.000000

Adds `placement` to intel_indicators so the builder chooses where the indicator
shows on the target role's dashboard: «kpi» (المؤشرات الرئيسية) or «comparison»
(رسم مقارنة المراكز). Editable from the builder (no buried values).
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0040'
down_revision: Union[str, Sequence[str], None] = '0039'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('intel_indicators') as batch:
        batch.add_column(
            sa.Column('placement', sa.String(length=20), nullable=False, server_default='kpi')
        )


def downgrade() -> None:
    with op.batch_alter_table('intel_indicators') as batch:
        batch.drop_column('placement')
