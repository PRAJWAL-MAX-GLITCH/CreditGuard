from sqlalchemy import (
    Boolean,
    Column,
    DateTime,
    ForeignKey,
    Integer,
    JSON,
    String,
    Text,
    func,
)
from sqlalchemy.orm import relationship

from app.database.base import Base


class NotificationPreference(Base):
    """Per-user reminder schedule and notification channel preferences."""

    __tablename__ = "notification_preferences"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
        index=True,
    )
    email_enabled = Column(Boolean, nullable=False, default=True, server_default="true")
    in_app_enabled = Column(Boolean, nullable=False, default=True, server_default="true")
    reminder_days = Column(
        JSON,
        nullable=False,
        default=lambda: [7, 3, 1, 0],
    )
    preferred_timezone = Column(
        String(64),
        nullable=False,
        default="Asia/Kolkata",
        server_default="Asia/Kolkata",
    )
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    updated_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
        onupdate=func.now(),
    )

    user = relationship("User")


class InAppNotification(Base):
    """Stores delivered in-app notification inbox entries for each user."""

    __tablename__ = "in_app_notifications"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(
        Integer,
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    reminder_id = Column(
        Integer,
        ForeignKey("reminders.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    title = Column(String(150), nullable=False)
    message = Column(Text, nullable=False)
    notification_type = Column(
        String(30),
        nullable=False,
        default="UPCOMING",
        server_default="UPCOMING",
    )
    is_read = Column(Boolean, nullable=False, default=False, server_default="false", index=True)
    created_at = Column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    user = relationship("User")
    reminder = relationship("Reminder")
