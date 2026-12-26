from datetime import date, datetime, timezone
from decimal import Decimal
import math

from sqlalchemy.orm import Session

from app.models.credit_card import CreditCard
from app.models.payment import Payment, PaymentStatus, PaymentType
from app.schemas.payment import PaymentCreate, PaymentUpdate
from app.services.finance_service import is_payment_overdue, quantize_money
from app.services.reminder_service import cancel_future_reminders_for_payment


class PaymentConflictError(Exception):
    """Raised on invalid payment state transitions or duplicate mark-paid attempts."""


class CardNotFoundError(Exception):
    """Raised when a linked credit card does not exist or belong to the user."""


def serialize_payment(payment: Payment) -> dict:
    return {
        "id": payment.id,
        "user_id": payment.user_id,
        "credit_card_id": payment.credit_card_id,
        "payment_title": payment.payment_title,
        "amount": payment.amount,
        "payment_type": payment.payment_type,
        "payment_status": payment.payment_status,
        "due_date": payment.due_date,
        "paid_at": payment.paid_at,
        "description": payment.description,
        "is_overdue": is_payment_overdue(payment),
        "created_at": payment.created_at,
        "updated_at": payment.updated_at,
    }


def _validate_card_ownership(
    db: Session,
    user_id: int,
    credit_card_id: int | None,
) -> CreditCard | None:
    if credit_card_id is None:
        return None
    card = (
        db.query(CreditCard)
        .filter(
            CreditCard.id == credit_card_id,
            CreditCard.user_id == user_id,
            CreditCard.is_active.is_(True),
        )
        .first()
    )
    if card is None:
        raise CardNotFoundError("Linked credit card not found or inactive.")
    return card


def create_payment(db: Session, user_id: int, payload: PaymentCreate) -> Payment:
    _validate_card_ownership(db, user_id, payload.credit_card_id)

    initial_status = (
        PaymentStatus.OVERDUE
        if payload.due_date < date.today()
        else PaymentStatus.PENDING
    )

    payment = Payment(
        user_id=user_id,
        credit_card_id=payload.credit_card_id,
        payment_title=payload.payment_title,
        amount=payload.amount,
        payment_type=payload.payment_type,
        payment_status=initial_status,
        due_date=payload.due_date,
        description=payload.description,
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)
    return payment


def list_user_payments(
    db: Session,
    user_id: int,
    payment_status: PaymentStatus | None = None,
    payment_type: PaymentType | None = None,
) -> list[Payment]:
    query = db.query(Payment).filter(Payment.user_id == user_id)
    if payment_status is not None:
        query = query.filter(Payment.payment_status == payment_status)
    if payment_type is not None:
        query = query.filter(Payment.payment_type == payment_type)
    return query.order_by(Payment.created_at.desc()).all()


def get_user_payment(db: Session, user_id: int, payment_id: int) -> Payment | None:
    return (
        db.query(Payment)
        .filter(Payment.id == payment_id, Payment.user_id == user_id)
        .first()
    )


def update_payment(
    db: Session,
    user_id: int,
    payment: Payment,
    payload: PaymentUpdate,
) -> Payment:
    if payment.payment_status in (PaymentStatus.PAID, PaymentStatus.CANCELLED):
        raise PaymentConflictError(
            f"Cannot edit a payment with status '{payment.payment_status.value}'."
        )

    update_data = payload.model_dump(exclude_unset=True)
    if "credit_card_id" in update_data:
        _validate_card_ownership(db, user_id, update_data["credit_card_id"])

    for field, value in update_data.items():
        setattr(payment, field, value)

    if "due_date" in update_data:
        payment.payment_status = (
            PaymentStatus.OVERDUE
            if payment.due_date < date.today()
            else PaymentStatus.PENDING
        )

    db.add(payment)
    db.commit()
    db.refresh(payment)
    return payment


def cancel_payment(db: Session, payment: Payment) -> Payment:
    if payment.payment_status == PaymentStatus.PAID:
        raise PaymentConflictError("Cannot cancel a payment that is already marked as paid.")
    if payment.payment_status == PaymentStatus.CANCELLED:
        raise PaymentConflictError("Payment is already cancelled.")

    payment.payment_status = PaymentStatus.CANCELLED
    cancel_future_reminders_for_payment(db, payment.id)
    db.add(payment)
    db.commit()
    db.refresh(payment)
    return payment


def mark_payment_paid(db: Session, user_id: int, payment_id: int) -> Payment | None:
    """Atomically mark an eligible payment as PAID and adjust linked card balance.

    Uses row-level locking (SELECT ... FOR UPDATE) inside a single transaction
    to prevent duplicate payment recording and race conditions.
    """
    try:
        payment = (
            db.query(Payment)
            .filter(Payment.id == payment_id, Payment.user_id == user_id)
            .with_for_update()
            .first()
        )
        if payment is None:
            return None

        if payment.payment_status == PaymentStatus.PAID:
            raise PaymentConflictError("Payment has already been marked as paid.")
        if payment.payment_status == PaymentStatus.CANCELLED:
            raise PaymentConflictError("Cannot mark a cancelled payment as paid.")

        payment.payment_status = PaymentStatus.PAID
        payment.paid_at = datetime.now(timezone.utc)
        cancel_future_reminders_for_payment(db, payment.id)

        if payment.credit_card_id is not None:
            card = (
                db.query(CreditCard)
                .filter(
                    CreditCard.id == payment.credit_card_id,
                    CreditCard.user_id == user_id,
                )
                .with_for_update()
                .first()
            )
            if card is not None:
                updated_balance = quantize_money(card.current_outstanding - payment.amount)
                card.current_outstanding = max(Decimal("0.00"), updated_balance)
                db.add(card)

        db.add(payment)
        db.commit()
        db.refresh(payment)
        return payment
    except Exception:
        db.rollback()
        raise


def get_payment_history(
    db: Session,
    user_id: int,
    payment_status: PaymentStatus | None = None,
    payment_type: PaymentType | None = None,
    start_date: date | None = None,
    end_date: date | None = None,
    page: int = 1,
    page_size: int = 10,
) -> dict:
    query = db.query(Payment).filter(Payment.user_id == user_id)

    if payment_status is not None:
        query = query.filter(Payment.payment_status == payment_status)
    if payment_type is not None:
        query = query.filter(Payment.payment_type == payment_type)
    if start_date is not None:
        query = query.filter(Payment.due_date >= start_date)
    if end_date is not None:
        query = query.filter(Payment.due_date <= end_date)

    total = query.count()
    total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1

    items = (
        query.order_by(Payment.created_at.desc(), Payment.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
        .all()
    )

    return {
        "items": [serialize_payment(item) for item in items],
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": total_pages,
    }
