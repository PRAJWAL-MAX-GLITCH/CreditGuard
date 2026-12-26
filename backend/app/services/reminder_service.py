from datetime import date, datetime, time, timedelta, timezone
from zoneinfo import ZoneInfo

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.notification import InAppNotification, NotificationPreference
from app.models.payment import Payment, PaymentStatus
from app.models.reminder import Reminder, ReminderStatus, ReminderType
from app.models.user import User
from app.schemas.reminder import (
    NotificationPreferenceUpdate,
    ReminderCreate,
    ReminderUpdate,
)
from app.services.notification_service import (
    send_email_notification,
    send_in_app_notification,
)

DEFAULT_REMINDER_DAYS = [7, 3, 1, 0]
DEFAULT_TIMEZONE = "Asia/Kolkata"


class ReminderConflictError(Exception):
    """Raised on duplicate reminder or invalid reminder state transition."""


class PaymentNotFoundError(Exception):
    """Raised when a payment does not exist or does not belong to the user."""


def get_or_create_preferences(db: Session, user_id: int) -> NotificationPreference:
    """Return a user's notification preferences, creating defaults if missing."""
    prefs = (
        db.query(NotificationPreference)
        .filter(NotificationPreference.user_id == user_id)
        .first()
    )
    if prefs is None:
        prefs = NotificationPreference(
            user_id=user_id,
            email_enabled=True,
            in_app_enabled=True,
            reminder_days=list(DEFAULT_REMINDER_DAYS),
            preferred_timezone=DEFAULT_TIMEZONE,
        )
        db.add(prefs)
        db.commit()
        db.refresh(prefs)
    return prefs


def update_preferences(
    db: Session,
    user_id: int,
    payload: NotificationPreferenceUpdate,
) -> NotificationPreference:
    prefs = get_or_create_preferences(db, user_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(prefs, field, value)
    db.add(prefs)
    db.commit()
    db.refresh(prefs)
    return prefs


def create_custom_reminder(
    db: Session,
    user_id: int,
    payload: ReminderCreate,
) -> Reminder:
    payment = (
        db.query(Payment)
        .filter(Payment.id == payload.payment_id, Payment.user_id == user_id)
        .first()
    )
    if payment is None:
        raise PaymentNotFoundError("Payment not found.")

    if payment.payment_status in (PaymentStatus.PAID, PaymentStatus.CANCELLED):
        raise ReminderConflictError(
            "Cannot create reminders for paid or cancelled payments."
        )

    reminder = Reminder(
        user_id=user_id,
        payment_id=payload.payment_id,
        reminder_title=payload.reminder_title.strip(),
        reminder_message=payload.reminder_message.strip(),
        reminder_date=payload.reminder_date,
        reminder_type=payload.reminder_type,
        reminder_status=ReminderStatus.SCHEDULED,
    )
    db.add(reminder)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ReminderConflictError("A reminder for this payment, type, and date already exists.") from exc
    db.refresh(reminder)
    return reminder


def list_user_reminders(
    db: Session,
    user_id: int,
    reminder_type: ReminderType | None = None,
    reminder_status: ReminderStatus | None = None,
) -> list[Reminder]:
    query = db.query(Reminder).filter(Reminder.user_id == user_id)
    if reminder_type is not None:
        query = query.filter(Reminder.reminder_type == reminder_type)
    if reminder_status is not None:
        query = query.filter(Reminder.reminder_status == reminder_status)
    return query.order_by(Reminder.reminder_date.asc()).all()


def get_user_reminder(db: Session, user_id: int, reminder_id: int) -> Reminder | None:
    return (
        db.query(Reminder)
        .filter(Reminder.id == reminder_id, Reminder.user_id == user_id)
        .first()
    )


def update_reminder(
    db: Session,
    reminder: Reminder,
    payload: ReminderUpdate,
) -> Reminder:
    if reminder.reminder_status != ReminderStatus.SCHEDULED:
        raise ReminderConflictError("Only scheduled reminders can be updated.")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(reminder, field, value)

    db.add(reminder)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise ReminderConflictError("Updated reminder conflicts with an existing reminder.") from exc
    db.refresh(reminder)
    return reminder


def cancel_reminder(db: Session, reminder: Reminder) -> Reminder:
    if reminder.reminder_status == ReminderStatus.CANCELLED:
        raise ReminderConflictError("Reminder is already cancelled.")
    reminder.reminder_status = ReminderStatus.CANCELLED
    db.add(reminder)
    db.commit()
    db.refresh(reminder)
    return reminder


def cancel_future_reminders_for_payment(db: Session, payment_id: int) -> int:
    """Cancel all remaining SCHEDULED reminders when a payment is paid or cancelled."""
    count = (
        db.query(Reminder)
        .filter(
            Reminder.payment_id == payment_id,
            Reminder.reminder_status == ReminderStatus.SCHEDULED,
        )
        .update({Reminder.reminder_status: ReminderStatus.CANCELLED})
    )
    return count


def _reminder_datetime_utc(target_date: date, tz_name: str) -> datetime:
    """Convert a local 09:00 AM reminder date in the user's timezone to UTC."""
    try:
        tz = ZoneInfo(tz_name)
    except Exception:
        tz = ZoneInfo(DEFAULT_TIMEZONE)
    local_dt = datetime.combine(target_date, time(hour=9, minute=0), tzinfo=tz)
    return local_dt.astimezone(timezone.utc)


def generate_reminders_for_user(
    db: Session,
    user: User,
    today_override: date | None = None,
) -> int:
    """Idempotently generate upcoming, due-today, and overdue reminders for one active user."""
    if not user.is_active:
        return 0

    prefs = get_or_create_preferences(db, user.id)
    tz_name = prefs.preferred_timezone or DEFAULT_TIMEZONE
    schedule_days = prefs.reminder_days or list(DEFAULT_REMINDER_DAYS)

    today = today_override or datetime.now(ZoneInfo(tz_name)).date()

    payments = (
        db.query(Payment)
        .filter(
            Payment.user_id == user.id,
            Payment.payment_status.in_([PaymentStatus.PENDING, PaymentStatus.OVERDUE]),
        )
        .all()
    )

    created_count = 0

    for payment in payments:
        # Update overdue status if due date has passed
        if payment.due_date < today and payment.payment_status == PaymentStatus.PENDING:
            payment.payment_status = PaymentStatus.OVERDUE
            db.add(payment)

        days_until_due = (payment.due_date - today).days

        candidate: tuple[ReminderType, str, str, date] | None = None

        if days_until_due < 0:
            overdue_days = abs(days_until_due)
            candidate = (
                ReminderType.OVERDUE,
                f"Overdue: {payment.payment_title}",
                f"Your payment '{payment.payment_title}' of INR {payment.amount} is overdue by {overdue_days} day(s).",
                today,
            )
        elif days_until_due == 0 and 0 in schedule_days:
            candidate = (
                ReminderType.DUE_TODAY,
                f"Due Today: {payment.payment_title}",
                f"Your payment '{payment.payment_title}' of INR {payment.amount} is due today.",
                today,
            )
        elif days_until_due in schedule_days:
            urgency = "Urgent: " if days_until_due == 1 else ""
            candidate = (
                ReminderType.UPCOMING,
                f"{urgency}{payment.payment_title} due in {days_until_due} day(s)",
                f"Reminder: '{payment.payment_title}' of INR {payment.amount} is due on {payment.due_date.isoformat()}.",
                today,
            )

        if candidate is None:
            continue

        r_type, r_title, r_message, r_day = candidate
        r_dt = _reminder_datetime_utc(r_day, tz_name)

        exists = (
            db.query(Reminder.id)
            .filter(
                Reminder.payment_id == payment.id,
                Reminder.reminder_type == r_type,
                Reminder.reminder_date == r_dt,
            )
            .first()
        )
        if exists is not None:
            continue

        reminder = Reminder(
            user_id=user.id,
            payment_id=payment.id,
            reminder_title=r_title,
            reminder_message=r_message,
            reminder_date=r_dt,
            reminder_type=r_type,
            reminder_status=ReminderStatus.SCHEDULED,
        )
        db.add(reminder)
        created_count += 1

    if created_count > 0 or payments:
        db.commit()

    return created_count


def generate_all_reminders(db: Session, today_override: date | None = None) -> int:
    """Generate smart reminders across all active users."""
    active_users = db.query(User).filter(User.is_active.is_(True)).all()
    total_created = 0
    for user in active_users:
        total_created += generate_reminders_for_user(db, user, today_override=today_override)
    return total_created


def process_due_reminders(db: Session, now_override: datetime | None = None) -> dict:
    """Deliver all due SCHEDULED reminders via user-enabled notification channels."""
    now = now_override or datetime.now(timezone.utc)
    due_reminders = (
        db.query(Reminder)
        .filter(
            Reminder.reminder_status == ReminderStatus.SCHEDULED,
            Reminder.reminder_date <= now,
        )
        .all()
    )

    sent_count = 0
    failed_count = 0
    skipped_count = 0

    for reminder in due_reminders:
        payment = db.query(Payment).filter(Payment.id == reminder.payment_id).first()
        user = db.query(User).filter(User.id == reminder.user_id).first()

        if (
            payment is None
            or user is None
            or not user.is_active
            or payment.payment_status in (PaymentStatus.PAID, PaymentStatus.CANCELLED)
        ):
            reminder.reminder_status = ReminderStatus.CANCELLED
            db.add(reminder)
            skipped_count += 1
            continue

        prefs = get_or_create_preferences(db, user.id)
        delivered = False

        if prefs.in_app_enabled:
            send_in_app_notification(
                db=db,
                user_id=user.id,
                reminder_id=reminder.id,
                title=reminder.reminder_title,
                message=reminder.reminder_message,
                notification_type=reminder.reminder_type.value,
            )
            delivered = True

        if prefs.email_enabled:
            email_ok, _ = send_email_notification(
                to_email=user.email,
                subject=f"[CreditGuard] {reminder.reminder_title}",
                body=reminder.reminder_message,
            )
            delivered = delivered or email_ok

        if delivered:
            reminder.reminder_status = ReminderStatus.SENT
            reminder.sent_at = now
            sent_count += 1
        else:
            reminder.reminder_status = ReminderStatus.FAILED
            failed_count += 1

        db.add(reminder)

    db.commit()
    return {
        "processed": len(due_reminders),
        "sent": sent_count,
        "failed": failed_count,
        "skipped": skipped_count,
    }


def get_notification_inbox(db: Session, user_id: int) -> dict:
    items = (
        db.query(InAppNotification)
        .filter(InAppNotification.user_id == user_id)
        .order_by(InAppNotification.created_at.desc(), InAppNotification.id.desc())
        .all()
    )
    unread_count = sum(1 for item in items if not item.is_read)
    return {"unread_count": unread_count, "items": items}


def mark_notification_read(
    db: Session,
    user_id: int,
    notification_id: int,
) -> InAppNotification | None:
    item = (
        db.query(InAppNotification)
        .filter(
            InAppNotification.id == notification_id,
            InAppNotification.user_id == user_id,
        )
        .first()
    )
    if item is None:
        return None
    item.is_read = True
    db.add(item)
    db.commit()
    db.refresh(item)
    return item


def mark_all_notifications_read(db: Session, user_id: int) -> int:
    count = (
        db.query(InAppNotification)
        .filter(
            InAppNotification.user_id == user_id,
            InAppNotification.is_read.is_(False),
        )
        .update({InAppNotification.is_read: True})
    )
    db.commit()
    return count


def clear_all_notifications(db: Session, user_id: int) -> int:
    count = (
        db.query(InAppNotification)
        .filter(InAppNotification.user_id == user_id)
        .delete()
    )
    db.commit()
    return count
