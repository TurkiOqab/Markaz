"""app_users table + sessions support app-user logins

Revision ID: 0020
Revises: 0019
Create Date: 2026-05-23 01:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = '0020'
down_revision: Union[str, Sequence[str], None] = '0019'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        'app_users',
        sa.Column('id', sa.Integer(), nullable=False),
        sa.Column('username', sa.String(length=50), nullable=False),
        sa.Column('role', sa.String(length=20), nullable=False),
        sa.Column('number', sa.Integer(), nullable=True),
        sa.Column('display_name', sa.String(length=120), nullable=False),
        sa.Column('password_hash', sa.String(length=200), nullable=False),
        sa.Column('rabea_user_id', sa.Integer(), nullable=True),
        sa.Column('created_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.Column('updated_at', sa.DateTime(), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(['rabea_user_id'], ['app_users.id'], ondelete='SET NULL'),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index(op.f('ix_app_users_username'), 'app_users', ['username'], unique=True)
    op.create_index(op.f('ix_app_users_role'), 'app_users', ['role'], unique=False)

    with op.batch_alter_table('sessions') as batch_op:
        batch_op.alter_column('chief_id', existing_type=sa.Integer(), nullable=True)
        batch_op.add_column(sa.Column('app_user_id', sa.Integer(), nullable=True))
        batch_op.create_foreign_key(
            'fk_sessions_app_user', 'app_users', ['app_user_id'], ['id'], ondelete='CASCADE'
        )


def downgrade() -> None:
    with op.batch_alter_table('sessions') as batch_op:
        batch_op.drop_constraint('fk_sessions_app_user', type_='foreignkey')
        batch_op.drop_column('app_user_id')
        batch_op.alter_column('chief_id', existing_type=sa.Integer(), nullable=False)
    op.drop_index(op.f('ix_app_users_role'), table_name='app_users')
    op.drop_index(op.f('ix_app_users_username'), table_name='app_users')
    op.drop_table('app_users')
