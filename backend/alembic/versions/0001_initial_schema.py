"""Initial CreditGuard schema

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-25 15:45:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "0001_initial_schema"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


payment_type_enum = sa.Enum(
    "CREDIT_CARD_BILL",
    "EMI",
    "LOAN",
    "OTHER",
    name="payment_type_enum",
)

payment_status_enum = sa.Enum(
    "PENDING",
    "PAID",
    "OVERDUE",
    "CANCELLED",
    name="payment_status_enum",
)

reminder_status_enum = sa.Enum(
    "SCHEDULED",
    "SENT",
    "DISMISSED",
    "CANCELLED",
    name="reminder_status_enum",
)


def upgrade() -> None:
    """Create initial CreditGuard tables: users, credit_cards, payments, reminders."""
    op.create_table(
        "users",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("full_name", sa.String(length=120), nullable=False),
        sa.Column("email", sa.String(length=255), nullable=False),
        sa.Column("hashed_password", sa.String(length=255), nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default="true", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column(
            "updated_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_users_email"), "users", ["email"], unique=True)
    op.create_index(op.f("ix_users_id"), "users", ["id"], unique=False)

    op.create_table(
        "credit_cards",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("card_name", sa.String(length=100), nullable=False),
        sa.Column("bank_name", sa.String(length=100), nullable=False),
        sa.Column("credit_limit", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column(
            "current_outstanding",
            sa.Numeric(precision=12, scale=2),
            server_default="0",
            nullable=False,
        ),
        sa.Column("billing_date", sa.SmallInteger(), nullable=False),
        sa.Column("due_date", sa.SmallInteger(), nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("credit_limit > 0", name="ck_credit_cards_limit_positive"),
        sa.CheckConstraint(
            "current_outstanding >= 0",
            name="ck_credit_cards_outstanding_non_negative",
        ),
        sa.CheckConstraint(
            "billing_date >= 1 AND billing_date <= 31",
            name="ck_credit_cards_billing_date_valid",
        ),
        sa.CheckConstraint(
            "due_date >= 1 AND due_date <= 31",
            name="ck_credit_cards_due_date_valid",
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_credit_cards_id"), "credit_cards", ["id"], unique=False)
    op.create_index(
        op.f("ix_credit_cards_user_id"), "credit_cards", ["user_id"], unique=False
    )

    op.create_table(
        "payments",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("credit_card_id", sa.Integer(), nullable=True),
        sa.Column("amount", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("payment_type", payment_type_enum, nullable=False),
        sa.Column(
            "payment_status",
            payment_status_enum,
            server_default="PENDING",
            nullable=False,
        ),
        sa.Column("due_date", sa.Date(), nullable=False),
        sa.Column("paid_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.CheckConstraint("amount > 0", name="ck_payments_amount_positive"),
        sa.ForeignKeyConstraint(
            ["credit_card_id"], ["credit_cards.id"], ondelete="SET NULL"
        ),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_payments_credit_card_id"), "payments", ["credit_card_id"], unique=False
    )
    op.create_index(op.f("ix_payments_due_date"), "payments", ["due_date"], unique=False)
    op.create_index(op.f("ix_payments_id"), "payments", ["id"], unique=False)
    op.create_index(op.f("ix_payments_user_id"), "payments", ["user_id"], unique=False)

    op.create_table(
        "reminders",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("payment_id", sa.Integer(), nullable=False),
        sa.Column("reminder_date", sa.DateTime(timezone=True), nullable=False),
        sa.Column(
            "reminder_status",
            reminder_status_enum,
            server_default="SCHEDULED",
            nullable=False,
        ),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["payment_id"], ["payments.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_reminders_id"), "reminders", ["id"], unique=False)
    op.create_index(
        op.f("ix_reminders_payment_id"), "reminders", ["payment_id"], unique=False
    )
    op.create_index(
        op.f("ix_reminders_reminder_date"), "reminders", ["reminder_date"], unique=False
    )
    op.create_index(
        op.f("ix_reminders_user_id"), "reminders", ["user_id"], unique=False
    )


def downgrade() -> None:
    """Drop CreditGuard initial tables and PostgreSQL enum types."""
    op.drop_index(op.f("ix_reminders_user_id"), table_name="reminders")
    op.drop_index(op.f("ix_reminders_reminder_date"), table_name="reminders")
    op.drop_index(op.f("ix_reminders_payment_id"), table_name="reminders")
    op.drop_index(op.f("ix_reminders_id"), table_name="reminders")
    op.drop_table("reminders")

    op.drop_index(op.f("ix_payments_user_id"), table_name="payments")
    op.drop_index(op.f("ix_payments_id"), table_name="payments")
    op.drop_index(op.f("ix_payments_due_date"), table_name="payments")
    op.drop_index(op.f("ix_payments_credit_card_id"), table_name="payments")
    op.drop_table("payments")

    op.drop_index(op.f("ix_credit_cards_user_id"), table_name="credit_cards")
    op.drop_index(op.f("ix_credit_cards_id"), table_name="credit_cards")
    op.drop_table("credit_cards")

    op.drop_index(op.f("ix_users_id"), table_name="users")
    op.drop_index(op.f("ix_users_email"), table_name="users")
    op.drop_table("users")

    bind = op.get_bind()
    reminder_status_enum.drop(bind, checkfirst=True)
    payment_status_enum.drop(bind, checkfirst=True)
    payment_type_enum.drop(bind, checkfirst=True)
