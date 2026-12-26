from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.database.connection import get_db
from app.models.reminder import ReminderStatus, ReminderType
from app.models.user import User
from app.schemas.reminder import (
    ReminderCreate,
    ReminderResponse,
    ReminderUpdate,
)
from app.services.reminder_service import (
    PaymentNotFoundError,
    ReminderConflictError,
    cancel_reminder,
    create_custom_reminder,
    get_user_reminder,
    list_user_reminders,
    update_reminder,
)

router = APIRouter(prefix="/api/v1/reminders", tags=["Reminders"])


@router.get("/upcoming", response_model=list[ReminderResponse])
def get_upcoming_reminders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get scheduled upcoming and due-today reminders for the authenticated user."""
    all_reminders = list_user_reminders(
        db,
        current_user.id,
        reminder_status=ReminderStatus.SCHEDULED,
    )
    return [
        r
        for r in all_reminders
        if r.reminder_type in (ReminderType.UPCOMING, ReminderType.DUE_TODAY)
    ]


@router.get("/overdue", response_model=list[ReminderResponse])
def get_overdue_reminders(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get overdue payment reminders for the authenticated user."""
    return list_user_reminders(
        db,
        current_user.id,
        reminder_type=ReminderType.OVERDUE,
    )


@router.post("/", response_model=ReminderResponse, status_code=status.HTTP_201_CREATED)
def add_custom_reminder(
    payload: ReminderCreate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Create a custom reminder for one of the user's unpaid payments."""
    try:
        return create_custom_reminder(db, current_user.id, payload)
    except PaymentNotFoundError as exc:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=str(exc),
        ) from exc
    except ReminderConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc


@router.get("/", response_model=list[ReminderResponse])
def get_reminders(
    reminder_type: ReminderType | None = Query(default=None),
    reminder_status: ReminderStatus | None = Query(default=None),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """List reminders belonging to the authenticated user."""
    return list_user_reminders(
        db,
        current_user.id,
        reminder_type=reminder_type,
        reminder_status=reminder_status,
    )


@router.get("/{reminder_id}", response_model=ReminderResponse)
def get_reminder_details(
    reminder_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get details for a single reminder owned by the authenticated user."""
    reminder = get_user_reminder(db, current_user.id, reminder_id)
    if reminder is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reminder not found.",
        )
    return reminder


@router.put("/{reminder_id}", response_model=ReminderResponse)
def edit_reminder(
    reminder_id: int,
    payload: ReminderUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update a scheduled reminder."""
    reminder = get_user_reminder(db, current_user.id, reminder_id)
    if reminder is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reminder not found.",
        )
    try:
        return update_reminder(db, reminder, payload)
    except ReminderConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc


@router.delete("/{reminder_id}")
def delete_reminder(
    reminder_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Cancel a reminder."""
    reminder = get_user_reminder(db, current_user.id, reminder_id)
    if reminder is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Reminder not found.",
        )
    try:
        cancel_reminder(db, reminder)
    except ReminderConflictError as exc:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=str(exc),
        ) from exc
    return {
        "message": "Reminder cancelled successfully.",
        "id": reminder_id,
        "reminder_status": ReminderStatus.CANCELLED.value,
    }
