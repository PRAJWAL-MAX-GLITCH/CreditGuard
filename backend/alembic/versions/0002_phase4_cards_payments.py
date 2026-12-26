"""Phase 4 credit cards and payments schema updates

Revision ID: 0002_phase4_cards_payments
Revises: 0001_initial_schema
Create Date: 2026-12-25 16:00:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "0002_phase4_cards_payments"
down_revision: Union[str, Sequence[str], None] = "0001_initial_schema"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Apply Phase 4 columns, constraints, and enum value updates."""
    # Add CREDIT_CARD to payment_type_enum outside a transaction block
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE payment_type_enum ADD VALUE IF NOT EXISTS 'CREDIT_CARD'")

    # Credit cards updates
    op.add_column(
        "credit_cards",
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
    )
    op.add_column(
        "credit_cards",
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    )
    op.create_check_constraint(
        "ck_credit_cards_outstanding_within_limit",
        "credit_cards",
        "current_outstanding <= credit_limit",
    )

    # Payments updates
    op.add_column(
        "payments",
        sa.Column(
            "payment_title",
            sa.String(length=150),
            server_default="Payment",
            nullable=False,
        ),
    )
    op.add_column(
        "payments",
        sa.Column("description", sa.Text(), nullable=True),
    )
    op.add_column(
        "payments",
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
    )


def downgrade() -> None:
    """Revert Phase 4 column and constraint additions."""
    op.drop_column("payments", "updated_at")
    op.drop_column("payments", "description")
    op.drop_column("payments", "payment_title")

    op.drop_constraint(
        "ck_credit_cards_outstanding_within_limit",
        "credit_cards",
        type_="check",
    )
    op.drop_column("credit_cards", "updated_at")
    op.drop_column("credit_cards", "is_active")
