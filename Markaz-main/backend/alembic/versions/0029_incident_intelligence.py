"""incident intelligence: settings + pattern-suggestion + applied-suggestion

Revision ID: 0029
Revises: 0028
Create Date: 2026-05-27 00:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0029'
down_revision: Union[str, Sequence[str], None] = '0028'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'intelligence_settings',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('cluster_threshold_count', sa.Integer(), nullable=False, server_default='5'),
        sa.Column('cluster_threshold_days', sa.Integer(), nullable=False, server_default='30'),
        sa.Column('pattern_dimensions', sa.Text(), nullable=False, server_default='["type","district","cause"]'),
        sa.Column('observation_repeat_threshold', sa.Integer(), nullable=False, server_default='2'),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    # Seed the singleton row so the detector + UI have something to read from day one.
    op.execute(
        "INSERT INTO intelligence_settings (id, cluster_threshold_count, cluster_threshold_days, "
        "pattern_dimensions, observation_repeat_threshold) "
        "VALUES (1, 5, 30, '[\"type\",\"district\",\"cause\"]', 2)"
    )

    op.create_table(
        'intelligence_pattern_suggestions',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('incident_type', sa.String(length=50), nullable=False),
        sa.Column('sub_type_code', sa.String(length=20), nullable=True),
        sa.Column('district', sa.String(length=100), nullable=True),
        sa.Column('cause', sa.String(length=200), nullable=True),
        sa.Column('suggestion', sa.Text(), nullable=False),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )

    op.create_table(
        'intelligence_applied_suggestions',
        sa.Column('id', sa.Integer(), nullable=False),
        # FK lives in the ORM only — SQLite ALTER won't accept inline FKs on later changes,
        # and create_table inside Alembic on SQLite handles this fine via batch ops.
        sa.Column('pattern_suggestion_id', sa.Integer(), nullable=False),
        sa.Column('applied_at', sa.Date(), nullable=False),
        sa.Column('notes', sa.Text(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['pattern_suggestion_id'], ['intelligence_pattern_suggestions.id'], ondelete='CASCADE'),
        sa.PrimaryKeyConstraint('id'),
    )


def downgrade() -> None:
    op.drop_table('intelligence_applied_suggestions')
    op.drop_table('intelligence_pattern_suggestions')
    op.drop_table('intelligence_settings')
