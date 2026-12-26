"""Phase 5 smart reminders and notifications schema

Revision ID: 0003_phase5_reminders_notifications
Revises: 0002_phase4_cards_payments
Create Date: 2026-12-25 16:06:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = "0003_phase5_reminders"
down_revision: Union[str, Sequence[str], None] = "0002_phase4_cards_payments"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


reminder_type_enum = sa.Enum(
    "UPCOMING",
    "DUE_TODAY",
    "OVERDUE",
    name="reminder_type_enum",
)


def upgrade() -> None:
    """Extend reminders table and add notification_preferences & in_app_notifications."""
    with op.get_context().autocommit_block():
        op.execute("ALTER TYPE reminder_status_enum ADD VALUE IF NOT EXISTS 'FAILED'")

    reminder_type_enum.create(op.get_bind(), checkfirst=True)

    # Extend reminders table
    op.add_column(
        "reminders",
        sa.Column(
            "reminder_title",
            sa.String(length=150),
            server_default="Payment Reminder",
            nullable=False,
        ),
    )
    op.add_column(
        "reminders",
        sa.Column(
            "reminder_message",
            sa.Text(),
            server_default="You have an upcoming scheduled payment.",
            nullable=False,
        ),
    )
    op.add_column(
        "reminders",
        sa.Column(
            "reminder_type",
            reminder_type_enum,
            server_default="UPCOMING",
            nullable=False,
        ),
    )
    op.add_column(
        "reminders",
        sa.Column("sent_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_unique_constraint(
        "uq_reminders_payment_type_date",
        "reminders",
        ["payment_id", "reminder_type", "reminder_date"],
    )

    # Create notification_preferences table
    op.create_table(
        "notification_preferences",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("email_enabled", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("in_app_enabled", sa.Boolean(), server_default="true", nullable=False),
        sa.Column("reminder_days", sa.JSON(), nullable=False),
        sa.Column(
            "preferred_timezone",
            sa.String(length=64),
            server_default="Asia/Kolkata",
            nullable=False,
        ),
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
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("user_id"),
    )
    op.create_index(
        op.f("ix_notification_preferences_id"),
        "notification_preferences",
        ["id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_notification_preferences_user_id"),
        "notification_preferences",
        ["user_id"],
        unique=True,
    )

    # Create in_app_notifications table
    op.create_table(
        "in_app_notifications",
        sa.Column("id", sa.Integer(), nullable=False),
        sa.Column("user_id", sa.Integer(), nullable=False),
        sa.Column("reminder_id", sa.Integer(), nullable=True),
        sa.Column("title", sa.String(length=150), nullable=False),
        sa.Column("message", sa.Text(), nullable=False),
        sa.Column(
            "notification_type",
            sa.String(length=30),
            server_default="UPCOMING",
            nullable=False,
        ),
        sa.Column("is_read", sa.Boolean(), server_default="false", nullable=False),
        sa.Column(
            "created_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.ForeignKeyConstraint(["reminder_id"], ["reminders.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        op.f("ix_in_app_notifications_id"),
        "in_app_notifications",
        ["id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_in_app_notifications_is_read"),
        "in_app_notifications",
        ["is_read"],
        unique=False,
    )
    op.create_index(
        op.f("ix_in_app_notifications_reminder_id"),
        "in_app_notifications",
        ["reminder_id"],
        unique=False,
    )
    op.create_index(
        op.f("ix_in_app_notifications_user_id"),
        "in_app_notifications",
        ["user_id"],
        unique=False,
    )


def downgrade() -> None:
    """Drop Phase 5 tables and added reminder columns."""
    op.drop_index(op.f("ix_in_app_notifications_user_id"), table_name="in_app_notifications")
    op.drop_index(op.f("ix_in_app_notifications_reminder_id"), table_name="in_app_notifications")
    op.drop_index(op.f("ix_in_app_notifications_is_read"), table_name="in_app_notifications")
    op.drop_index(op.f("ix_in_app_notifications_id"), table_name="in_app_notifications")
    op.drop_table("in_app_notifications")

    op.drop_index(op.f("ix_notification_preferences_user_id"), table_name="notification_preferences")
    op.drop_index(op.f("ix_notification_preferences_id"), table_name="notification_preferences")
    op.drop_table("notification_preferences")

    op.drop_constraint("uq_reminders_payment_type_date", "reminders", type_="unique")
    op.drop_column("reminders", "sent_at")
    op.drop_column("reminders", "reminder_type")
    op.drop_column("reminders", "reminder_message")
    op.drop_column("reminders", "reminder_title")

    reminder_type_enum.drop(op.get_bind(), checkfirst=True)
