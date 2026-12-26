from datetime import date, datetime, timedelta, timezone
from unittest.mock import MagicMock, patch
import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.celery_app import celery_app
from app.database.connection import SessionLocal
from app.main import app
from app.models.notification import InAppNotification, NotificationPreference
from app.models.payment import PaymentStatus
from app.models.reminder import Reminder, ReminderStatus, ReminderType
from app.models.user import User
from app.services.notification_service import send_email_notification
from app.services.reminder_service import (
    generate_reminders_for_user,
    process_due_reminders,
)

client = TestClient(app)
STRONG_PASSWORD = "StrongPassword@123"


def _create_user(label: str):
    email = f"p5_{label}_{uuid.uuid4().hex[:8]}@example.com"
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": f"User {label}",
            "email": email,
            "password": STRONG_PASSWORD,
            "confirm_password": STRONG_PASSWORD,
        },
    )
    assert reg.status_code == 201
    user_id = reg.json()["id"]
    token = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": STRONG_PASSWORD},
    ).json()["access_token"]
    return user_id, email, {"Authorization": f"Bearer {token}"}


@pytest.fixture
def two_users():
    u_a = _create_user("a")
    u_b = _create_user("b")
    yield u_a, u_b
    db = SessionLocal()
    try:
        for _, email, _ in (u_a, u_b):
            user = db.query(User).filter(User.email == email).first()
            if user is not None:
                db.query(InAppNotification).filter(InAppNotification.user_id == user.id).delete()
                db.query(NotificationPreference).filter(NotificationPreference.user_id == user.id).delete()
                db.delete(user)
        db.commit()
    finally:
        db.close()


def test_custom_reminder_crud_and_isolation(two_users):
    (_, _, headers_a), (_, _, headers_b) = two_users
    due = (date.today() + timedelta(days=5)).isoformat()

    payment = client.post(
        "/api/v1/payments/",
        headers=headers_a,
        json={
            "payment_title": "Axis Loan EMI",
            "amount": "14240.00",
            "payment_type": "EMI",
            "due_date": due,
        },
    ).json()

    rem_dt = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    created = client.post(
        "/api/v1/reminders/",
        headers=headers_a,
        json={
            "payment_id": payment["id"],
            "reminder_title": "Check EMI balance",
            "reminder_message": "Ensure funds are ready for EMI.",
            "reminder_date": rem_dt,
            "reminder_type": "UPCOMING",
        },
    )
    assert created.status_code == 201
    rem_id = created.json()["id"]

    # Retrieve & upcoming
    assert len(client.get("/api/v1/reminders/", headers=headers_a).json()) == 1
    assert len(client.get("/api/v1/reminders/upcoming", headers=headers_a).json()) == 1

    # Update scheduled reminder
    updated = client.put(
        f"/api/v1/reminders/{rem_id}",
        headers=headers_a,
        json={"reminder_title": "Updated EMI alert"},
    )
    assert updated.status_code == 200
    assert updated.json()["reminder_title"] == "Updated EMI alert"

    # Cross-user isolation
    assert client.get(f"/api/v1/reminders/{rem_id}", headers=headers_b).status_code == 404
    assert client.delete(f"/api/v1/reminders/{rem_id}", headers=headers_b).status_code == 404

    # Cancel reminder
    cancelled = client.delete(f"/api/v1/reminders/{rem_id}", headers=headers_a)
    assert cancelled.status_code == 200
    assert cancelled.json()["reminder_status"] == "CANCELLED"


def test_smart_generation_deduplication_overdue_paid_skip_and_delivery(two_users):
    (user_a_id, _, headers_a), _ = two_users
    today = date.today()

    # Payment due in 3 days (matches default schedule [7, 3, 1, 0])
    p_upcoming = client.post(
        "/api/v1/payments/",
        headers=headers_a,
        json={
            "payment_title": "HDFC Bill",
            "amount": "5000.00",
            "payment_type": "CREDIT_CARD",
            "due_date": (today + timedelta(days=3)).isoformat(),
        },
    ).json()

    # Payment overdue by 2 days
    client.post(
        "/api/v1/payments/",
        headers=headers_a,
        json={
            "payment_title": "Phone EMI",
            "amount": "2500.00",
            "payment_type": "EMI",
            "due_date": (today - timedelta(days=2)).isoformat(),
        },
    )

    # Paid payment (must NOT generate reminders)
    p_paid = client.post(
        "/api/v1/payments/",
        headers=headers_a,
        json={
            "payment_title": "Already Paid Bill",
            "amount": "1200.00",
            "payment_type": "OTHER",
            "due_date": (today + timedelta(days=1)).isoformat(),
        },
    ).json()
    assert client.post(f"/api/v1/payments/{p_paid['id']}/mark-paid", headers=headers_a).status_code == 200

    db = SessionLocal()
    try:
        user_a = db.query(User).filter(User.id == user_a_id).first()

        # First generation creates 2 reminders (upcoming + overdue, skips paid)
        first_count = generate_reminders_for_user(db, user_a, today_override=today)
        assert first_count == 2

        # Second generation is idempotent (0 duplicates!)
        second_count = generate_reminders_for_user(db, user_a, today_override=today)
        assert second_count == 0

        # Process due reminders (simulate future timestamp so both are due)
        future_now = datetime.now(timezone.utc) + timedelta(days=1)
        summary = process_due_reminders(db, now_override=future_now)
        assert summary["sent"] >= 2
    finally:
        db.close()

    # Verify inbox unread count, mark read, and clear
    inbox = client.get("/api/v1/notifications/", headers=headers_a).json()
    assert inbox["unread_count"] == 2
    first_notif_id = inbox["items"][0]["id"]
    assert client.put(f"/api/v1/notifications/{first_notif_id}/read", headers=headers_a).status_code == 200
    assert client.get("/api/v1/notifications/", headers=headers_a).json()["unread_count"] == 1
    assert client.put("/api/v1/notifications/read-all", headers=headers_a).status_code == 200
    assert client.get("/api/v1/notifications/", headers=headers_a).json()["unread_count"] == 0
    assert client.delete("/api/v1/notifications/clear", headers=headers_a).status_code == 200

    # Verify marking upcoming payment paid cancels any future scheduled reminders
    rem_future = client.post(
        "/api/v1/reminders/",
        headers=headers_a,
        json={
            "payment_id": p_upcoming["id"],
            "reminder_title": "Future Check",
            "reminder_message": "Should cancel when paid.",
            "reminder_date": (datetime.now(timezone.utc) + timedelta(days=2)).isoformat(),
        },
    ).json()
    client.post(f"/api/v1/payments/{p_upcoming['id']}/mark-paid", headers=headers_a)
    rem_after = client.get(f"/api/v1/reminders/{rem_future['id']}", headers=headers_a).json()
    assert rem_after["reminder_status"] == "CANCELLED"


def test_notification_preferences_and_mocked_email_and_celery_schedule(two_users):
    (_, _, headers_a), _ = two_users

    # Default preferences
    prefs = client.get("/api/v1/notifications/preferences", headers=headers_a)
    assert prefs.status_code == 200
    assert prefs.json()["preferred_timezone"] == "Asia/Kolkata"

    # Update preferences
    updated = client.put(
        "/api/v1/notifications/preferences",
        headers=headers_a,
        json={
            "email_enabled": False,
            "in_app_enabled": True,
            "reminder_days": [5, 2, 0],
            "preferred_timezone": "UTC",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["reminder_days"] == [5, 2, 0]
    assert updated.json()["email_enabled"] is False
    assert updated.json()["preferred_timezone"] == "UTC"

    # Mocked SMTP email test (no real external email sent)
    with patch("app.services.notification_service.settings") as mock_settings, patch(
        "app.services.notification_service.smtplib.SMTP"
    ) as mock_smtp:
        mock_settings.SMTP_HOST = "smtp.test.local"
        mock_settings.SMTP_PORT = 587
        mock_settings.SMTP_FROM_EMAIL = "no-reply@creditguard.test"
        mock_settings.SMTP_USE_TLS = True
        mock_settings.SMTP_USER = "tester"
        mock_settings.SMTP_PASSWORD = "secret"

        mock_server = MagicMock()
        mock_smtp.return_value.__enter__.return_value = mock_server
        ok, msg = send_email_notification("user@example.com", "Test Subject", "Test Body")
        assert ok is True
        assert mock_server.starttls.called
        assert mock_server.send_message.called

    # Verify Celery Beat schedule is registered
    assert "generate-smart-reminders-hourly" in celery_app.conf.beat_schedule
    assert "process-due-reminders-every-15-min" in celery_app.conf.beat_schedule
