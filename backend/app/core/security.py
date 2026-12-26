from datetime import datetime, timedelta, timezone
from typing import Any

import jwt
from pwdlib import PasswordHash

from app.core.config import settings

# Argon2 password hasher via pwdlib (recommended default)
_password_hash = PasswordHash.recommended()


def _get_jwt_secret() -> str:
    """Return the configured JWT secret key or fail fast if unset."""
    if not settings.JWT_SECRET_KEY:
        raise RuntimeError(
            "JWT_SECRET_KEY is not configured. Please set it in backend/.env."
        )
    return settings.JWT_SECRET_KEY


def hash_password(plain_password: str) -> str:
    """Hash a plain-text password using Argon2."""
    return _password_hash.hash(plain_password)


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verify a plain-text password against its stored Argon2 hash."""
    return _password_hash.verify(plain_password, hashed_password)


def create_access_token(
    subject: str,
    expires_delta: timedelta | None = None,
) -> str:
    """Generate a signed JWT access token with expiration claim."""
    now = datetime.now(timezone.utc)
    expire = now + (
        expires_delta
        if expires_delta is not None
        else timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    )
    payload: dict[str, Any] = {
        "sub": str(subject),
        "iat": now,
        "exp": expire,
    }
    return jwt.encode(
        payload,
        _get_jwt_secret(),
        algorithm=settings.JWT_ALGORITHM,
    )


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT access token.

    Raises:
        jwt.ExpiredSignatureError: If the token has expired.
        jwt.InvalidTokenError: If the token signature or structure is invalid.
    """
    return jwt.decode(
        token,
        _get_jwt_secret(),
        algorithms=[settings.JWT_ALGORITHM],
    )
