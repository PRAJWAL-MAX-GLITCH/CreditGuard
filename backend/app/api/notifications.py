from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.auth import get_current_user
from app.database.connection import get_db
from app.models.user import User
from app.schemas.reminder import (
    InAppNotificationResponse,
    NotificationInboxResponse,
    NotificationPreferenceResponse,
    NotificationPreferenceUpdate,
)
from app.services.reminder_service import (
    clear_all_notifications,
    get_notification_inbox,
    get_or_create_preferences,
    mark_all_notifications_read,
    mark_notification_read,
    update_preferences,
)

router = APIRouter(prefix="/api/v1/notifications", tags=["Notifications"])


@router.get("/preferences", response_model=NotificationPreferenceResponse)
def read_notification_preferences(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Get the authenticated user's notification preferences."""
    return get_or_create_preferences(db, current_user.id)


@router.put("/preferences", response_model=NotificationPreferenceResponse)
def edit_notification_preferences(
    payload: NotificationPreferenceUpdate,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Update the authenticated user's notification preferences."""
    return update_preferences(db, current_user.id, payload)


@router.get("/", response_model=NotificationInboxResponse)
def read_notification_inbox(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Return the authenticated user's in-app notifications and unread count."""
    return get_notification_inbox(db, current_user.id)


@router.put("/read-all")
def mark_all_read(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark all in-app notifications as read."""
    updated = mark_all_notifications_read(db, current_user.id)
    return {"message": "All notifications marked as read.", "updated": updated}


@router.put("/{notification_id}/read", response_model=InAppNotificationResponse)
def mark_single_read(
    notification_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Mark one in-app notification as read."""
    item = mark_notification_read(db, current_user.id, notification_id)
    if item is None:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Notification not found.",
        )
    return item


@router.delete("/clear")
def clear_notifications(
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    """Clear all in-app notifications for the authenticated user."""
    deleted = clear_all_notifications(db, current_user.id)
    return {"message": "Notifications cleared.", "deleted": deleted}
