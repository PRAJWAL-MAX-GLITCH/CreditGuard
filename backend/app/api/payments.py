from datetime import date

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.database.connection import get_db
from app.models.payment import PaymentStatus, PaymentType
from app.models.user import User
from app.schemas.payment import (
    PaymentCreate,
    PaymentHistoryResponse,
    PaymentResponse,
    PaymentUpdate,
)
from app.services.payment_service import (
    CardNotFoundError,
    PaymentConflictError,
    cancel_payment,
    create_payment,
    get_payment_history,
    get_user_payment,
    list_user_payments,
    mark_payment_paid,
    serialize_payment,
    update_payment,
)

router = APIRouter(prefix="/api/v1/payments", tags=["Payments"])


@router.get("/history", response_model=PaymentHistoryResponse)
def read_payment_history(
    payment_status: PaymentStatus | None = Query(default=None),
    payment_type: PaymentType | None = Query(default=None),
    start_date: date | None = Query(default=None),
    end_date: date | None = Query(default=None),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=10, ge=1, le=100),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Retrieve paginated payment history with status, type, and date range filters."""
    return get_payment_history(
        db=db,
        user_id=current_user.id,
        payment_status=payment_status,
        payment_type=payment_type,
        start_date=start_date,
        end_date=end_date,
        page=page,
        page_size=page_size,
    )


@router.post("/", response_model=PaymentResponse, status_code=status.HTTP_201_CREATED)
def add_payment(
    payload: PaymentCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a new payment tracking record."""
    try:
        payment = create_payment(db, current_user.id, payload)
    except CardNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    return serialize_payment(payment)


@router.get("/", response_model=list[PaymentResponse])
def get_payments(
    payment_status: PaymentStatus | None = Query(default=None),
    payment_type: PaymentType | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List the authenticated user's payment records."""
    payments = list_user_payments(
        db,
        current_user.id,
        payment_status=payment_status,
        payment_type=payment_type,
    )
    return [serialize_payment(p) for p in payments]


@router.get("/{payment_id}", response_model=PaymentResponse)
def get_payment_details(
    payment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get details for a single payment owned by the authenticated user."""
    payment = get_user_payment(db, current_user.id, payment_id)
    if payment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found.",
        )
    return serialize_payment(payment)


@router.put("/{payment_id}", response_model=PaymentResponse)
def edit_payment(
    payment_id: int,
    payload: PaymentUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update eligible fields of an unpaid payment record."""
    payment = get_user_payment(db, current_user.id, payment_id)
    if payment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found.",
        )
    try:
        updated = update_payment(db, current_user.id, payment, payload)
    except CardNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except PaymentConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return serialize_payment(updated)


@router.delete("/{payment_id}")
def delete_payment(
    payment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Safely cancel an unpaid payment record."""
    payment = get_user_payment(db, current_user.id, payment_id)
    if payment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found.",
        )
    try:
        cancel_payment(db, payment)
    except PaymentConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return {
        "message": "Payment cancelled successfully.",
        "id": payment_id,
        "payment_status": PaymentStatus.CANCELLED.value,
    }


@router.post("/{payment_id}/mark-paid", response_model=PaymentResponse)
def record_payment_as_paid(
    payment_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Atomically record a user-declared payment as PAID and update linked card balance."""
    try:
        payment = mark_payment_paid(db, current_user.id, payment_id)
    except PaymentConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc

    if payment is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Payment not found.",
        )
    return serialize_payment(payment)
