import enum

from sqlalchemy import (
    Column,
    DateTime,
    Enum,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import relationship

from app.database.base import Base


class ReminderType(str, enum.Enum):
    UPCOMING = "UPCOMING"
    DUE_TODAY = "DUE_TODAY"
    OVERDUE = "OVERDUE"


class ReminderStatus(str, enum.Enum):
    SCHEDULED = "SCHEDULED"
    SENT = "SENT"
    FAILED = "FAILED"
    CANCELLED = "CANCELLED"


class Reminder(Base):
    """Stores scheduled and processed payment reminders."""

    __tablename__ = "reminders"
    __table_args__ = (
        UniqueConstraint(
            "payment_id",
            "reminder_type",
            "reminder_date",
            name="uq_reminders_payment_type_date",
        ),
    )

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    payment_id = Column(
        Integer,
        ForeignKey("payments.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    reminder_title = Column(
        String(150),
        nullable=False,
        server_default="Payment Reminder",
    )
    reminder_message = Column(
        Text,
        nullable=False,
        server_default="You have an upcoming scheduled payment.",
    )
    reminder_date = Column(DateTime(timezone=True), nullable=False, index=True)
    reminder_type = Column(
        Enum(ReminderType, name="reminder_type_enum"),
        nullable=False,
        default=ReminderType.UPCOMING,
        server_default=ReminderType.UPCOMING.value,
    )
    reminder_status = Column(
        Enum(ReminderStatus, name="reminder_status_enum"),
        nullable=False,
        default=ReminderStatus.SCHEDULED,
        server_default=ReminderStatus.SCHEDULED.value,
    )
    sent_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    user = relationship("User", back_populates="reminders")
    payment = relationship("Payment", back_populates="reminders")

    def __repr__(self) -> str:
        return f"<Reminder id={self.id} type={self.reminder_type} status={self.reminder_status}>"
