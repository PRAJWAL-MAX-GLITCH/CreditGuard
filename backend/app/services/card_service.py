from sqlalchemy.orm import Session

from app.models.credit_card import CreditCard
from app.schemas.credit_card import CreditCardCreate, CreditCardUpdate
from app.services.finance_service import (
    calculate_available_credit,
    calculate_utilization_percentage,
)


def serialize_card(card: CreditCard) -> dict:
    """Attach computed available_credit and utilization_percentage to a card."""
    return {
        "id": card.id,
        "user_id": card.user_id,
        "card_name": card.card_name,
        "bank_name": card.bank_name,
        "credit_limit": card.credit_limit,
        "current_outstanding": card.current_outstanding,
        "available_credit": calculate_available_credit(
            card.credit_limit, card.current_outstanding
        ),
        "utilization_percentage": calculate_utilization_percentage(
            card.credit_limit, card.current_outstanding
        ),
        "billing_date": card.billing_date,
        "due_date": card.due_date,
        "is_active": card.is_active,
        "created_at": card.created_at,
        "updated_at": card.updated_at,
    }


def create_card(db: Session, user_id: int, payload: CreditCardCreate) -> CreditCard:
    card = CreditCard(
        user_id=user_id,
        card_name=payload.card_name,
        bank_name=payload.bank_name,
        credit_limit=payload.credit_limit,
        current_outstanding=payload.current_outstanding,
        billing_date=payload.billing_date,
        due_date=payload.due_date,
        is_active=True,
    )
    db.add(card)
    db.commit()
    db.refresh(card)
    return card


def list_user_cards(
    db: Session,
    user_id: int,
    include_inactive: bool = False,
) -> list[CreditCard]:
    query = db.query(CreditCard).filter(CreditCard.user_id == user_id)
    if not include_inactive:
        query = query.filter(CreditCard.is_active.is_(True))
    return query.order_by(CreditCard.created_at.desc()).all()


def get_user_card(db: Session, user_id: int, card_id: int) -> CreditCard | None:
    return (
        db.query(CreditCard)
        .filter(CreditCard.id == card_id, CreditCard.user_id == user_id)
        .first()
    )


def update_card(
    db: Session,
    card: CreditCard,
    payload: CreditCardUpdate,
) -> CreditCard:
    update_data = payload.model_dump(exclude_unset=True)

    new_limit = update_data.get("credit_limit", card.credit_limit)
    new_outstanding = update_data.get("current_outstanding", card.current_outstanding)

    if new_outstanding > new_limit:
        raise ValueError("Current outstanding balance cannot exceed credit limit.")

    for field, value in update_data.items():
        setattr(card, field, value)

    db.add(card)
    db.commit()
    db.refresh(card)
    return card


def deactivate_card(db: Session, card: CreditCard) -> CreditCard:
    """Soft-deactivate a credit card to preserve historical payment references."""
    card.is_active = False
    db.add(card)
    db.commit()
    db.refresh(card)
    return card
