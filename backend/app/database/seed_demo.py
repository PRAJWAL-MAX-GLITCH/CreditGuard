"""Idempotent demo data seeder for CreditGuard.

Usage (from backend/ directory with venv activated):
    python -m app.database.seed_demo           # Seed demo account if missing (idempotent)
    python -m app.database.seed_demo --reset   # Delete ONLY demo user data and re-seed
    python -m app.database.seed_demo --clear   # Delete ONLY demo user data

Never modifies or deletes any non-demo user accounts or financial records.
"""

import argparse
from datetime import date, datetime, time, timedelta, timezone
from decimal import Decimal
import os

from sqlalchemy.orm import Session

from app.core.security import hash_password
from app.database.connection import SessionLocal
from app.models.ai_chat import AIConversation, AIMessage
from app.models.credit_card import CreditCard
from app.models.notification import InAppNotification, NotificationPreference
from app.models.payment import Payment, PaymentStatus, PaymentType
from app.models.reminder import Reminder, ReminderStatus, ReminderType
from app.models.user import User

DEMO_USER_EMAIL = os.getenv("DEMO_USER_EMAIL", "demo@creditguard.app").strip().lower()
DEMO_USER_PASSWORD = os.getenv("DEMO_USER_PASSWORD", "DemoUser@2026")
DEMO_USER_NAME = "Demo User (Sample Data)"


def _utc_at_9am(target_date: date) -> datetime:
    """Return a timezone-aware UTC datetime corresponding to 09:00 UTC on target_date."""
    return datetime.combine(target_date, time(hour=9, minute=0), tzinfo=timezone.utc)


def _shift_month(base: date, months_delta: int, day: int) -> date:
    """Shift a date by months_delta safely clamping the day to month length."""
    year = base.year + (base.month - 1 + months_delta) // 12
    month = (base.month - 1 + months_delta) % 12 + 1
    if month == 12:
        last_day = 31
    else:
        last_day = (date(year, month + 1, 1) - timedelta(days=1)).day
    return date(year, month, min(day, last_day))


def clear_demo_data(db: Session) -> bool:
    """Safely delete ONLY the dedicated demo user and its cascaded records."""
    demo_user = db.query(User).filter(User.email == DEMO_USER_EMAIL).first()
    if demo_user is None:
        return False

    try:
        # Delete child rows explicitly for safety alongside FK cascades
        db.query(AIMessage).filter(AIMessage.user_id == demo_user.id).delete()
        db.query(AIConversation).filter(AIConversation.user_id == demo_user.id).delete()
        db.query(InAppNotification).filter(
            InAppNotification.user_id == demo_user.id
        ).delete()
        db.query(NotificationPreference).filter(
            NotificationPreference.user_id == demo_user.id
        ).delete()
        db.query(Reminder).filter(Reminder.user_id == demo_user.id).delete()
        db.query(Payment).filter(Payment.user_id == demo_user.id).delete()
        db.query(CreditCard).filter(CreditCard.user_id == demo_user.id).delete()
        db.delete(demo_user)
        db.commit()
        return True
    except Exception:
        db.rollback()
        raise


def seed_demo_data(db: Session, target_email: str | None = None) -> dict:
    """Create realistic synthetic financial records idempotently for demo or target user."""
    email = (target_email or DEMO_USER_EMAIL).strip().lower()
    today = date.today()
    now_utc = datetime.now(timezone.utc)

    try:
        demo_user = db.query(User).filter(User.email == email).first()
        user_created = False
        if demo_user is None:
            if target_email is not None:
                raise LookupError(f"User with email '{email}' not found.")
            demo_user = User(
                full_name=DEMO_USER_NAME,
                email=email,
                hashed_password=hash_password(DEMO_USER_PASSWORD),
                is_active=True,
            )
            db.add(demo_user)
            db.flush()
            user_created = True

        # Ensure notification preferences exist
        prefs = (
            db.query(NotificationPreference)
            .filter(NotificationPreference.user_id == demo_user.id)
            .first()
        )
        if prefs is None:
            prefs = NotificationPreference(
                user_id=demo_user.id,
                email_enabled=True,
                in_app_enabled=True,
                reminder_days=[7, 3, 1, 0],
                preferred_timezone="Asia/Kolkata",
            )
            db.add(prefs)

        # Idempotent Credit Cards (Exact totals: Limit ₹2,00,000 | Outstanding ₹42,500 | Util 21.25%)
        card_specs = [
            {
                "card_name": "Millennia Credit Card",
                "bank_name": "HDFC Bank",
                "credit_limit": Decimal("100000.00"),
                "current_outstanding": Decimal("25000.00"),
                "billing_date": 10,
                "due_date": 28,
            },
            {
                "card_name": "Amazon Pay Card",
                "bank_name": "ICICI Bank",
                "credit_limit": Decimal("60000.00"),
                "current_outstanding": Decimal("12500.00"),
                "billing_date": 5,
                "due_date": 23,
            },
            {
                "card_name": "SimplyCLICK Card",
                "bank_name": "SBI Card",
                "credit_limit": Decimal("40000.00"),
                "current_outstanding": Decimal("5000.00"),
                "billing_date": 15,
                "due_date": 3,
            },
        ]

        cards_by_bank: dict[str, CreditCard] = {}
        cards_created = 0
        for spec in card_specs:
            existing_card = (
                db.query(CreditCard)
                .filter(
                    CreditCard.user_id == demo_user.id,
                    CreditCard.bank_name == spec["bank_name"],
                    CreditCard.card_name == spec["card_name"],
                )
                .first()
            )
            if existing_card is None:
                existing_card = CreditCard(
                    user_id=demo_user.id,
                    is_active=True,
                    **spec,
                )
                db.add(existing_card)
                db.flush()
                cards_created += 1
            cards_by_bank[spec["bank_name"]] = existing_card

        hdfc = cards_by_bank["HDFC Bank"]
        icici = cards_by_bank["ICICI Bank"]
        sbi = cards_by_bank["SBI Card"]

        # Realistic synthetic payments across previous, current, and upcoming months
        payment_specs = [
            # 2 months ago (PAID)
            {
                "credit_card_id": hdfc.id,
                "payment_title": "HDFC Statement Bill (Prev -2M)",
                "amount": Decimal("18400.00"),
                "payment_type": PaymentType.CREDIT_CARD,
                "payment_status": PaymentStatus.PAID,
                "due_date": _shift_month(today, -2, 28),
                "paid_at": _utc_at_9am(_shift_month(today, -2, 25)),
                "description": "[DEMO] Synthetic historical credit card bill.",
            },
            {
                "credit_card_id": None,
                "payment_title": "Laptop No-Cost EMI",
                "amount": Decimal("6500.00"),
                "payment_type": PaymentType.EMI,
                "payment_status": PaymentStatus.PAID,
                "due_date": _shift_month(today, -2, 12),
                "paid_at": _utc_at_9am(_shift_month(today, -2, 11)),
                "description": "[DEMO] Monthly electronics EMI installment.",
            },
            # 1 month ago (PAID)
            {
                "credit_card_id": icici.id,
                "payment_title": "ICICI Statement Bill (Last Month)",
                "amount": Decimal("14200.00"),
                "payment_type": PaymentType.CREDIT_CARD,
                "payment_status": PaymentStatus.PAID,
                "due_date": _shift_month(today, -1, 23),
                "paid_at": _utc_at_9am(_shift_month(today, -1, 20)),
                "description": "[DEMO] Paid before due date.",
            },
            {
                "credit_card_id": sbi.id,
                "payment_title": "SBI Card Statement Bill",
                "amount": Decimal("7800.00"),
                "payment_type": PaymentType.CREDIT_CARD,
                "payment_status": PaymentStatus.PAID,
                "due_date": _shift_month(today, -1, 5),
                "paid_at": _utc_at_9am(_shift_month(today, -1, 4)),
                "description": "[DEMO] Synthetic card bill settlement.",
            },
            {
                "credit_card_id": None,
                "payment_title": "Broadband & Utility Bundle",
                "amount": Decimal("1899.00"),
                "payment_type": PaymentType.OTHER,
                "payment_status": PaymentStatus.PAID,
                "due_date": _shift_month(today, -1, 15),
                "paid_at": _utc_at_9am(_shift_month(today, -1, 14)),
                "description": "[DEMO] Recurring monthly utility payment.",
            },
            # Current month (PAID + OVERDUE + PENDING)
            {
                "credit_card_id": None,
                "payment_title": "Smartphone EMI Installment",
                "amount": Decimal("4250.00"),
                "payment_type": PaymentType.EMI,
                "payment_status": PaymentStatus.OVERDUE,
                "due_date": today - timedelta(days=3),
                "paid_at": None,
                "description": "[DEMO] Sample overdue EMI for alert demonstration.",
            },
            {
                "credit_card_id": hdfc.id,
                "payment_title": "HDFC Millennia Statement Due",
                "amount": Decimal("25000.00"),
                "payment_type": PaymentType.CREDIT_CARD,
                "payment_status": PaymentStatus.PENDING,
                "due_date": today + timedelta(days=4),
                "paid_at": None,
                "description": "[DEMO] Upcoming monthly credit card statement bill.",
            },
            {
                "credit_card_id": icici.id,
                "payment_title": "ICICI Amazon Pay Bill Due",
                "amount": Decimal("12500.00"),
                "payment_type": PaymentType.CREDIT_CARD,
                "payment_status": PaymentStatus.PENDING,
                "due_date": today + timedelta(days=11),
                "paid_at": None,
                "description": "[DEMO] Upcoming ICICI card statement.",
            },
            # Upcoming month (PENDING)
            {
                "credit_card_id": sbi.id,
                "payment_title": "SBI SimplyCLICK Statement",
                "amount": Decimal("5000.00"),
                "payment_type": PaymentType.CREDIT_CARD,
                "payment_status": PaymentStatus.PENDING,
                "due_date": _shift_month(today, 1, 3),
                "paid_at": None,
                "description": "[DEMO] Scheduled next-month credit card bill.",
            },
            {
                "credit_card_id": None,
                "payment_title": "Car Loan EMI (Next Month)",
                "amount": Decimal("14240.00"),
                "payment_type": PaymentType.EMI,
                "payment_status": PaymentStatus.PENDING,
                "due_date": _shift_month(today, 1, 10),
                "paid_at": None,
                "description": "[DEMO] Scheduled auto-loan EMI installment.",
            },
        ]

        payments_by_title: dict[str, Payment] = {}
        payments_created = 0
        for spec in payment_specs:
            existing_payment = (
                db.query(Payment)
                .filter(
                    Payment.user_id == demo_user.id,
                    Payment.payment_title == spec["payment_title"],
                )
                .first()
            )
            if existing_payment is None:
                existing_payment = Payment(user_id=demo_user.id, **spec)
                db.add(existing_payment)
                db.flush()
                payments_created += 1
            payments_by_title[spec["payment_title"]] = existing_payment

        # Sample Reminders
        overdue_payment = payments_by_title["Smartphone EMI Installment"]
        hdfc_due = payments_by_title["HDFC Millennia Statement Due"]
        icici_due = payments_by_title["ICICI Amazon Pay Bill Due"]

        reminder_specs = [
            {
                "payment_id": overdue_payment.id,
                "reminder_title": "Overdue: Smartphone EMI Installment",
                "reminder_message": "[DEMO] Your INR 4,250.00 EMI was due 3 days ago. Please review.",
                "reminder_date": _utc_at_9am(today - timedelta(days=2)),
                "reminder_type": ReminderType.OVERDUE,
                "reminder_status": ReminderStatus.SENT,
                "sent_at": now_utc - timedelta(days=2),
            },
            {
                "payment_id": hdfc_due.id,
                "reminder_title": "HDFC Millennia Statement due in 4 days",
                "reminder_message": "[DEMO] Upcoming bill of INR 25,000.00 is due soon.",
                "reminder_date": _utc_at_9am(today + timedelta(days=1)),
                "reminder_type": ReminderType.UPCOMING,
                "reminder_status": ReminderStatus.SCHEDULED,
                "sent_at": None,
            },
            {
                "payment_id": hdfc_due.id,
                "reminder_title": "Due Today: HDFC Millennia Statement",
                "reminder_message": "[DEMO] Final reminder for INR 25,000.00 statement due today.",
                "reminder_date": _utc_at_9am(today + timedelta(days=4)),
                "reminder_type": ReminderType.DUE_TODAY,
                "reminder_status": ReminderStatus.SCHEDULED,
                "sent_at": None,
            },
            {
                "payment_id": icici_due.id,
                "reminder_title": "ICICI Amazon Pay Bill reminder",
                "reminder_message": "[DEMO] Plan INR 12,500.00 ahead of your ICICI due date.",
                "reminder_date": _utc_at_9am(today + timedelta(days=4)),
                "reminder_type": ReminderType.UPCOMING,
                "reminder_status": ReminderStatus.SCHEDULED,
                "sent_at": None,
            },
        ]

        reminders_created = 0
        first_overdue_reminder = None
        for spec in reminder_specs:
            existing_rem = (
                db.query(Reminder)
                .filter(
                    Reminder.payment_id == spec["payment_id"],
                    Reminder.reminder_type == spec["reminder_type"],
                    Reminder.reminder_date == spec["reminder_date"],
                )
                .first()
            )
            if existing_rem is None:
                existing_rem = Reminder(user_id=demo_user.id, **spec)
                db.add(existing_rem)
                db.flush()
                reminders_created += 1
            if spec["reminder_type"] == ReminderType.OVERDUE:
                first_overdue_reminder = existing_rem

        # Sample In-App Notifications
        notif_specs = [
            {
                "reminder_id": first_overdue_reminder.id if first_overdue_reminder else None,
                "title": "Overdue: Smartphone EMI Installment",
                "message": "[DEMO] INR 4,250.00 EMI is overdue by 3 days. Review due date in Payments.",
                "notification_type": "OVERDUE",
                "is_read": False,
            },
            {
                "reminder_id": None,
                "title": "Upcoming: HDFC Millennia Statement",
                "message": "[DEMO] INR 25,000.00 statement bill is due in 4 days.",
                "notification_type": "UPCOMING",
                "is_read": False,
            },
            {
                "reminder_id": None,
                "title": "Payment Recorded: ICICI Statement Bill",
                "message": "[DEMO] Last month's INR 14,200.00 payment was recorded on time.",
                "notification_type": "UPCOMING",
                "is_read": True,
            },
        ]

        notifications_created = 0
        for spec in notif_specs:
            exists = (
                db.query(InAppNotification)
                .filter(
                    InAppNotification.user_id == demo_user.id,
                    InAppNotification.title == spec["title"],
                )
                .first()
            )
            if exists is None:
                db.add(InAppNotification(user_id=demo_user.id, **spec))
                notifications_created += 1

        db.commit()

        return {
            "demo_email": email,
            "user_created": user_created,
            "cards_created": cards_created,
            "payments_created": payments_created,
            "reminders_created": reminders_created,
            "notifications_created": notifications_created,
        }
    except Exception:
        db.rollback()
        raise


def main() -> None:
    parser = argparse.ArgumentParser(description="CreditGuard Demo Data Seeder")
    parser.add_argument(
        "--email",
        type=str,
        default=None,
        help="Optional existing user email to seed sample data into (without changing password).",
    )
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Delete ONLY demo user data and re-seed fresh sample records.",
    )
    parser.add_argument(
        "--clear",
        action="store_true",
        help="Delete ONLY demo user data without re-seeding.",
    )
    args = parser.parse_args()

    db = SessionLocal()
    try:
        if args.clear:
            deleted = clear_demo_data(db)
            print("Cleared demo user data." if deleted else "No demo user found to clear.")
            return

        if args.reset:
            clear_demo_data(db)
            print("Cleared existing demo user data.")

        result = seed_demo_data(db, target_email=args.email)
        print("Demo seed complete:", result)
    finally:
        db.close()


if __name__ == "__main__":
    main()
