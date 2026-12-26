from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.credit_card import (
    CreditCardCreate,
    CreditCardResponse,
    CreditCardUpdate,
)
from app.services.card_service import (
    create_card,
    deactivate_card,
    get_user_card,
    list_user_cards,
    serialize_card,
    update_card,
)

router = APIRouter(prefix="/api/v1/cards", tags=["Credit Cards"])


@router.post("/", response_model=CreditCardResponse, status_code=status.HTTP_201_CREATED)
def add_credit_card(
    payload: CreditCardCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Add a new non-sensitive credit card for the authenticated user."""
    card = create_card(db, current_user.id, payload)
    return serialize_card(card)


@router.get("/", response_model=list[CreditCardResponse])
def get_credit_cards(
    include_inactive: bool = Query(default=False),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List the authenticated user's credit cards with computed metrics."""
    cards = list_user_cards(db, current_user.id, include_inactive=include_inactive)
    return [serialize_card(card) for card in cards]


@router.get("/{card_id}", response_model=CreditCardResponse)
def get_credit_card_details(
    card_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get details for a single credit card owned by the authenticated user."""
    card = get_user_card(db, current_user.id, card_id)
    if card is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Credit card not found.",
        )
    return serialize_card(card)


@router.put("/{card_id}", response_model=CreditCardResponse)
def update_credit_card(
    card_id: int,
    payload: CreditCardUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update credit card details owned by the authenticated user."""
    card = get_user_card(db, current_user.id, card_id)
    if card is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Credit card not found.",
        )
    try:
        updated = update_card(db, card, payload)
    except ValueError as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=str(exc),
        ) from exc
    return serialize_card(updated)


@router.delete("/{card_id}")
def delete_credit_card(
    card_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Deactivate a credit card while preserving linked payment history."""
    card = get_user_card(db, current_user.id, card_id)
    if card is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Credit card not found.",
        )
    deactivate_card(db, card)
    return {
        "message": "Credit card deactivated successfully.",
        "id": card_id,
        "is_active": False,
    }
