from collections import defaultdict
from datetime import date
from decimal import Decimal

from sqlalchemy.orm import Session

from app.models.credit_card import CreditCard
from app.models.payment import Payment, PaymentStatus
from app.services.finance_service import (
    calculate_available_credit,
    calculate_utilization_percentage,
    is_payment_overdue,
    quantize_money,
)


def analyze_user_finances(db: Session, user_id: int) -> dict:
    """Analyze a single user's actual PostgreSQL card and payment records using Decimal."""
    active_cards = (
        db.query(CreditCard)
        .filter(CreditCard.user_id == user_id, CreditCard.is_active.is_(True))
        .all()
    )

    total_credit_limit = quantize_money(
        sum((c.credit_limit for c in active_cards), Decimal("0.00"))
    )
    total_outstanding = quantize_money(
        sum((c.current_outstanding for c in active_cards), Decimal("0.00"))
    )
    available_credit = calculate_available_credit(total_credit_limit, total_outstanding)
    utilization_percentage = calculate_utilization_percentage(
        total_credit_limit, total_outstanding
    )

    card_breakdown = [
        {
            "card_name": c.card_name,
            "bank_name": c.bank_name,
            "credit_limit": str(quantize_money(c.credit_limit)),
            "current_outstanding": str(quantize_money(c.current_outstanding)),
            "available_credit": str(
                calculate_available_credit(c.credit_limit, c.current_outstanding)
            ),
            "utilization_percentage": str(
                calculate_utilization_percentage(c.credit_limit, c.current_outstanding)
            ),
        }
        for c in active_cards
    ]

    payments = (
        db.query(Payment)
        .filter(Payment.user_id == user_id)
        .order_by(Payment.due_date.asc())
        .all()
    )
    today = date.today()

    pending_payments = [
        p
        for p in payments
        if p.payment_status == PaymentStatus.PENDING and not is_payment_overdue(p, today)
    ]
    overdue_payments = [
        p
        for p in payments
        if p.payment_status == PaymentStatus.OVERDUE or is_payment_overdue(p, today)
    ]
    paid_payments = [p for p in payments if p.payment_status == PaymentStatus.PAID]

    pending_amount = quantize_money(
        sum((p.amount for p in pending_payments), Decimal("0.00"))
    )
    overdue_amount = quantize_money(
        sum((p.amount for p in overdue_payments), Decimal("0.00"))
    )
    paid_amount = quantize_money(
        sum((p.amount for p in paid_payments), Decimal("0.00"))
    )

    eligible_count = len(pending_payments) + len(overdue_payments) + len(paid_payments)
    consistency_pct = (
        round((len(paid_payments) / eligible_count) * 100)
        if eligible_count > 0
        else 100
    )

    monthly_buckets: dict[str, dict[str, Decimal]] = defaultdict(
        lambda: {
            "paid": Decimal("0.00"),
            "pending": Decimal("0.00"),
            "overdue": Decimal("0.00"),
        }
    )
    for p in payments:
        if p.payment_status == PaymentStatus.CANCELLED:
            continue
        ref_date = p.paid_at.date() if p.paid_at else p.due_date
        month_key = ref_date.strftime("%Y-%m")
        if p.payment_status == PaymentStatus.PAID:
            monthly_buckets[month_key]["paid"] += p.amount
        elif p.payment_status == PaymentStatus.OVERDUE or is_payment_overdue(p, today):
            monthly_buckets[month_key]["overdue"] += p.amount
        else:
            monthly_buckets[month_key]["pending"] += p.amount

    monthly_trends = [
        {
            "month": month_key,
            "paid": str(quantize_money(vals["paid"])),
            "pending": str(quantize_money(vals["pending"])),
            "overdue": str(quantize_money(vals["overdue"])),
        }
        for month_key, vals in sorted(monthly_buckets.items())
    ]

    upcoming_items = [
        {
            "payment_title": p.payment_title,
            "amount": str(quantize_money(p.amount)),
            "payment_type": p.payment_type.value,
            "due_date": p.due_date.isoformat(),
        }
        for p in pending_payments[:5]
    ]

    overdue_items = [
        {
            "payment_title": p.payment_title,
            "amount": str(quantize_money(p.amount)),
            "payment_type": p.payment_type.value,
            "due_date": p.due_date.isoformat(),
        }
        for p in overdue_payments[:5]
    ]

    return {
        "has_financial_data": bool(active_cards or payments),
        "total_cards": len(active_cards),
        "total_credit_limit": str(total_credit_limit),
        "total_outstanding": str(total_outstanding),
        "available_credit": str(available_credit),
        "utilization_percentage": str(utilization_percentage),
        "pending_payments_count": len(pending_payments),
        "pending_payments_amount": str(pending_amount),
        "overdue_payments_count": len(overdue_payments),
        "overdue_payments_amount": str(overdue_amount),
        "paid_payments_count": len(paid_payments),
        "paid_payments_amount": str(paid_amount),
        "payment_consistency_pct": consistency_pct,
        "card_breakdown": card_breakdown,
        "upcoming_items": upcoming_items,
        "overdue_items": overdue_items,
        "monthly_trends": monthly_trends,
    }
