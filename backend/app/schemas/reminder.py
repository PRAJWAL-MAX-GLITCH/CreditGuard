from datetime import datetime
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.reminder import ReminderStatus, ReminderType


class ReminderCreate(BaseModel):
    """Payload for creating a custom payment reminder."""

    payment_id: int = Field(..., gt=0)
    reminder_title: str = Field(..., min_length=2, max_length=150)
    reminder_message: str = Field(..., min_length=2, max_length=500)
    reminder_date: datetime
    reminder_type: ReminderType = ReminderType.UPCOMING


class ReminderUpdate(BaseModel):
    """Payload for updating a scheduled reminder."""

    reminder_title: str | None = Field(default=None, min_length=2, max_length=150)
    reminder_message: str | None = Field(default=None, min_length=2, max_length=500)
    reminder_date: datetime | None = None
    reminder_type: ReminderType | None = None


class ReminderResponse(BaseModel):
    """Reminder API response."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    payment_id: int
    reminder_title: str
    reminder_message: str
    reminder_date: datetime
    reminder_type: ReminderType
    reminder_status: ReminderStatus
    sent_at: datetime | None
    created_at: datetime


class NotificationPreferenceUpdate(BaseModel):
    """Payload for updating user notification preferences."""

    email_enabled: bool | None = None
    in_app_enabled: bool | None = None
    reminder_days: list[int] | None = None
    preferred_timezone: str | None = Field(default=None, min_length=2, max_length=64)

    @field_validator("reminder_days")
    @classmethod
    def validate_reminder_days(cls, value: list[int] | None) -> list[int] | None:
        if value is None:
            return None
        cleaned = sorted({int(day) for day in value if 0 <= int(day) <= 60}, reverse=True)
        if not cleaned:
            raise ValueError("Provide at least one reminder day between 0 and 60.")
        return cleaned

    @field_validator("preferred_timezone")
    @classmethod
    def validate_timezone(cls, value: str | None) -> str | None:
        if value is None:
            return None
        try:
            ZoneInfo(value)
        except ZoneInfoNotFoundError as exc:
            raise ValueError(f"Invalid IANA timezone: {value}") from exc
        return value


class NotificationPreferenceResponse(BaseModel):
    """User notification preference response."""

    model_config = ConfigDict(from_attributes=True)

    user_id: int
    email_enabled: bool
    in_app_enabled: bool
    reminder_days: list[int]
    preferred_timezone: str
    created_at: datetime
    updated_at: datetime


class InAppNotificationResponse(BaseModel):
    """In-app notification inbox item."""

    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    reminder_id: int | None
    title: str
    message: str
    notification_type: str
    is_read: bool
    created_at: datetime


class NotificationInboxResponse(BaseModel):
    """Inbox list paired with unread count."""

    unread_count: int
    items: list[InAppNotificationResponse]
