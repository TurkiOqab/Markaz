"""indicator hierarchical aggregation — metric_key + aggregation method

Revision ID: 0039
Revises: 0038
Create Date: 2026-05-28 13:00:00.000000

Adds two columns to intel_indicators so the same metric rolls up the hierarchy:
- `metric_key`: shared identifier («الجاهزية») linking the same measurement across
  roles (center → rabea → region).
- `aggregation`: how per-subject values combine into the scope value
  (avg / sum / min / max). Both editable from the builder (no buried values).
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0039'
down_revision: Union[str, Sequence[str], None] = '0038'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('intel_indicators') as batch:
        batch.add_column(
            sa.Column('metric_key', sa.String(length=120), nullable=False, server_default='')
        )
        batch.add_column(
            sa.Column('aggregation', sa.String(length=10), nullable=False, server_default='avg')
        )
    op.create_index('ix_intel_indicators_metric_key', 'intel_indicators', ['metric_key'])
    # Backfill metric_key = name for existing rows so they group sensibly.
    op.execute("UPDATE intel_indicators SET metric_key = name WHERE metric_key = ''")


def downgrade() -> None:
    op.drop_index('ix_intel_indicators_metric_key', 'intel_indicators')
    with op.batch_alter_table('intel_indicators') as batch:
        batch.drop_column('aggregation')
        batch.drop_column('metric_key')
