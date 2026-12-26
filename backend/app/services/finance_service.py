from datetime import date
from decimal import Decimal, ROUND_HALF_UP

from sqlalchemy.orm import Session

from app.models.credit_card import CreditCard
from app.models.payment import Payment, PaymentStatus

TWO_PLACES = Decimal("0.01")


def quantize_money(amount: Decimal) -> Decimal:
    """Round a Decimal monetary value to 2 decimal places."""
    return amount.quantize(TWO_PLACES, rounding=ROUND_HALF_UP)


def calculate_available_credit(
    credit_limit: Decimal,
    current_outstanding: Decimal,
) -> Decimal:
    """Return available credit (credit_limit - current_outstanding)."""
    return quantize_money(credit_limit - current_outstanding)


def calculate_utilization_percentage(
    credit_limit: Decimal,
    current_outstanding: Decimal,
) -> Decimal:
    """Return credit utilization % safely handling zero credit limits."""
    if credit_limit <= Decimal("0"):
        return Decimal("0.00")
    percentage = (current_outstanding / credit_limit) * Decimal("100")
    return quantize_money(percentage)


def is_payment_overdue(payment: Payment, today: date | None = None) -> bool:
    """Determine if a payment record is unpaid and past its due date."""
    if payment.payment_status in (PaymentStatus.PAID, PaymentStatus.CANCELLED):
        return False
    check_date = today or date.today()
    return payment.due_date < check_date


def get_dashboard_summary(db: Session, user_id: int) -> dict:
    """Calculate aggregated credit card and payment metrics for one user."""
    active_cards = (
        db.query(CreditCard)
        .filter(CreditCard.user_id == user_id, CreditCard.is_active.is_(True))
        .all()
    )

    total_credit_limit = quantize_money(
        sum((card.credit_limit for card in active_cards), Decimal("0.00"))
    )
    total_outstanding = quantize_money(
        sum((card.current_outstanding for card in active_cards), Decimal("0.00"))
    )
    available_credit = calculate_available_credit(total_credit_limit, total_outstanding)
    utilization_percentage = calculate_utilization_percentage(
        total_credit_limit, total_outstanding
    )

    user_payments = db.query(Payment).filter(Payment.user_id == user_id).all()
    today = date.today()

    pending_payments = [
        p for p in user_payments if p.payment_status == PaymentStatus.PENDING
    ]
    overdue_payments = [
        p
        for p in user_payments
        if p.payment_status == PaymentStatus.OVERDUE or is_payment_overdue(p, today)
    ]

    pending_amount = quantize_money(
        sum((p.amount for p in pending_payments), Decimal("0.00"))
    )
    overdue_amount = quantize_money(
        sum((p.amount for p in overdue_payments), Decimal("0.00"))
    )

    return {
        "total_cards": len(active_cards),
        "total_credit_limit": total_credit_limit,
        "total_outstanding": total_outstanding,
        "available_credit": available_credit,
        "utilization_percentage": utilization_percentage,
        "pending_payments_count": len(pending_payments),
        "pending_payments_amount": pending_amount,
        "overdue_payments_count": len(overdue_payments),
        "overdue_payments_amount": overdue_amount,
    }
