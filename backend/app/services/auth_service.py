from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.security import hash_password, verify_password
from app.models.user import User
from app.schemas.auth import RegisterRequest
from app.schemas.user import UserUpdate


class DuplicateEmailError(Exception):
    """Raised when attempting to register with an email that already exists."""


def get_user_by_email(db: Session, email: str) -> User | None:
    """Look up a user by normalized email address."""
    return db.query(User).filter(User.email == email.strip().lower()).first()


def get_user_by_id(db: Session, user_id: int) -> User | None:
    """Look up a user by primary key ID."""
    return db.query(User).filter(User.id == user_id).first()


def register_user(db: Session, payload: RegisterRequest) -> User:
    """Create a new active user with an Argon2-hashed password."""
    normalized_email = payload.email.strip().lower()

    if get_user_by_email(db, normalized_email) is not None:
        raise DuplicateEmailError("An account with this email already exists.")

    user = User(
        full_name=payload.full_name,
        email=normalized_email,
        hashed_password=hash_password(payload.password),
        is_active=True,
    )
    db.add(user)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise DuplicateEmailError("An account with this email already exists.") from exc

    db.refresh(user)
    return user


def authenticate_user(db: Session, email: str, password: str) -> User | None:
    """Verify credentials without revealing whether the email exists.

    Returns the active User if valid, otherwise None.
    """
    user = get_user_by_email(db, email)
    if user is None:
        return None
    if not verify_password(password, user.hashed_password):
        return None
    if not user.is_active:
        return None
    return user


def update_user_profile(db: Session, user: User, payload: UserUpdate) -> User:
    """Update safe editable profile fields for an authenticated user."""
    user.full_name = payload.full_name
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def deactivate_user(db: Session, user: User) -> User:
    """Soft-deactivate a user account so financial records are preserved."""
    user.is_active = False
    db.add(user)
    db.commit()
    db.refresh(user)
    return user
