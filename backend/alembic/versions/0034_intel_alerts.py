"""intelligence alerts — fired when a rule's condition is met

Revision ID: 0034
Revises: 0033
Create Date: 2026-05-28 09:00:00.000000

The detection engine writes one row here every time it observes the data
crossing a rule's threshold (e.g. an employee's fitness dropping ≥ the rule's
percent). The dashboard reads this table to show «تنبيهات حالية» and to wire
the «تطبيق الاقتراح» / impact flow.

Schema notes:
- `rule_id` is FK→intel_rules (cascade delete: dropping a rule kills its alerts).
- `subject` is a short human label (e.g. employee name) used in the rendered
  alert text so the user sees who/what the alert is about.
- `payload_json` stores the variables used to render the template, so the
  alert can be re-rendered later if the template changes.
- `baseline_value` / `current_value` capture the before/after numbers the
  detector compared — impact measurement reads them.
- `status` is one of «new»/«applied»/«dismissed».
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0034'
down_revision: Union[str, Sequence[str], None] = '0033'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'intel_alerts',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column(
            'rule_id', sa.Integer(),
            sa.ForeignKey('intel_rules.id', ondelete='CASCADE'),
            nullable=False,
        ),
        sa.Column('domain', sa.String(length=30), nullable=False),
        sa.Column('subject_kind', sa.String(length=30), nullable=False),
        sa.Column('subject_id', sa.Integer(), nullable=True),
        sa.Column('subject_label', sa.String(length=200), nullable=False),
        sa.Column('alert_text', sa.Text(), nullable=False),
        sa.Column('suggestion_text', sa.Text(), nullable=False, server_default=''),
        sa.Column('payload_json', sa.Text(), nullable=False, server_default='{}'),
        sa.Column('baseline_value', sa.Float(), nullable=True),
        sa.Column('current_value', sa.Float(), nullable=True),
        sa.Column('status', sa.String(length=20), nullable=False, server_default='new'),
        sa.Column('applied_at', sa.DateTime(), nullable=True),
        sa.Column('applied_notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_intel_alerts_domain', 'intel_alerts', ['domain'])
    op.create_index('ix_intel_alerts_status', 'intel_alerts', ['status'])
    op.create_index('ix_intel_alerts_rule_id', 'intel_alerts', ['rule_id'])


def downgrade() -> None:
    op.drop_index('ix_intel_alerts_rule_id', 'intel_alerts')
    op.drop_index('ix_intel_alerts_status', 'intel_alerts')
    op.drop_index('ix_intel_alerts_domain', 'intel_alerts')
    op.drop_table('intel_alerts')
