from email.message import EmailMessage
import logging
import smtplib

from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.notification import InAppNotification

logger = logging.getLogger(__name__)


def send_in_app_notification(
    db: Session,
    user_id: int,
    title: str,
    message: str,
    notification_type: str = "UPCOMING",
    reminder_id: int | None = None,
) -> InAppNotification:
    """Persist an in-app notification record for the user."""
    notification = InAppNotification(
        user_id=user_id,
        reminder_id=reminder_id,
        title=title,
        message=message,
        notification_type=notification_type,
        is_read=False,
    )
    db.add(notification)
    db.flush()
    return notification


def send_email_notification(
    to_email: str,
    subject: str,
    body: str,
) -> tuple[bool, str]:
    """Send an email notification through configured SMTP credentials.

    Returns:
        (sent_ok, detail_message) without exposing SMTP passwords.
    """
    if not settings.SMTP_HOST:
        logger.info("SMTP_HOST not configured; skipping email delivery to %s", to_email)
        return False, "SMTP is not configured in environment variables."

    msg = EmailMessage()
    msg["From"] = settings.SMTP_FROM_EMAIL
    msg["To"] = to_email
    msg["Subject"] = subject
    msg.set_content(body)

    try:
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=10) as server:
            if settings.SMTP_USE_TLS:
                server.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                server.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            server.send_message(msg)
        return True, "Email sent successfully."
    except Exception as exc:
        logger.error("SMTP delivery failed (%s)", exc.__class__.__name__)
        return False, f"Email delivery failed ({exc.__class__.__name__})."


# Future notification channel interfaces (not yet integrated)
def send_sms_notification(phone_number: str, message: str) -> tuple[bool, str]:
    """Placeholder interface for future SMS gateway integration."""
    return False, "SMS notifications are not yet integrated."


def send_push_notification(device_token: str, title: str, body: str) -> tuple[bool, str]:
    """Placeholder interface for future web/mobile push notification integration."""
    return False, "Push notifications are not yet integrated."
