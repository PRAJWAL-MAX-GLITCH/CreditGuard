from datetime import timedelta
import uuid

import pytest
from fastapi.testclient import TestClient

from app.core.security import create_access_token
from app.database.connection import SessionLocal
from app.main import app
from app.models.user import User

client = TestClient(app)

STRONG_PASSWORD = "StrongPassword@123"


@pytest.fixture
def unique_email() -> str:
    email = f"auth_test_{uuid.uuid4().hex[:10]}@example.com"
    yield email
    # Clean up test record from PostgreSQL after each test
    db = SessionLocal()
    try:
        user = db.query(User).filter(User.email == email).first()
        if user is not None:
            db.delete(user)
            db.commit()
    finally:
        db.close()


def _register_user(email: str, full_name: str = "Test User", password: str = STRONG_PASSWORD):
    return client.post(
        "/api/v1/auth/register",
        json={
            "full_name": full_name,
            "email": email,
            "password": password,
            "confirm_password": password,
        },
    )


def _login_user(email: str, password: str = STRONG_PASSWORD):
    return client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": password},
    )


def test_successful_registration_and_no_password_exposed(unique_email):
    response = _register_user(unique_email, full_name="Prajwal Test")
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == unique_email
    assert data["full_name"] == "Prajwal Test"
    assert data["is_active"] is True
    assert "password" not in data
    assert "hashed_password" not in data

    # Confirm password is stored hashed (Argon2), never plain-text
    db = SessionLocal()
    try:
        db_user = db.query(User).filter(User.email == unique_email).first()
        assert db_user is not None
        assert db_user.hashed_password != STRONG_PASSWORD
        assert db_user.hashed_password.startswith("$argon2")
    finally:
        db.close()


def test_duplicate_email_registration(unique_email):
    first = _register_user(unique_email)
    assert first.status_code == 201

    second = _register_user(unique_email)
    assert second.status_code == 409
    assert "already exists" in second.json()["detail"].lower()


def test_successful_login_and_invalid_credentials(unique_email):
    _register_user(unique_email)

    ok_resp = _login_user(unique_email, STRONG_PASSWORD)
    assert ok_resp.status_code == 200
    token_data = ok_resp.json()
    assert token_data["token_type"] == "bearer"
    assert len(token_data["access_token"]) > 20

    wrong_pw = _login_user(unique_email, "WrongPassword@999")
    assert wrong_pw.status_code == 401

    unknown_email = _login_user(f"nobody_{unique_email}", STRONG_PASSWORD)
    assert unknown_email.status_code == 401

    # Generic message prevents email enumeration
    assert wrong_pw.json()["detail"] == unknown_email.json()["detail"]


def test_protected_endpoint_without_and_with_invalid_or_expired_token(unique_email):
    # No token
    assert client.get("/api/v1/users/me").status_code == 401

    # Invalid token
    invalid_headers = {"Authorization": "Bearer not-a-valid-jwt"}
    assert client.get("/api/v1/users/me", headers=invalid_headers).status_code == 401

    # Expired token
    reg = _register_user(unique_email)
    user_id = reg.json()["id"]
    expired_token = create_access_token(
        subject=str(user_id),
        expires_delta=timedelta(minutes=-5),
    )
    expired_headers = {"Authorization": f"Bearer {expired_token}"}
    assert client.get("/api/v1/users/me", headers=expired_headers).status_code == 401


def test_protected_profile_read_update_and_deactivate(unique_email):
    _register_user(unique_email, full_name="Original Name")
    token = _login_user(unique_email).json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    # Read profile with valid token
    me_resp = client.get("/api/v1/users/me", headers=headers)
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == unique_email
    assert me_resp.json()["full_name"] == "Original Name"
    assert "hashed_password" not in me_resp.json()

    # Update profile
    update_resp = client.put(
        "/api/v1/users/me",
        headers=headers,
        json={"full_name": "Updated Name"},
    )
    assert update_resp.status_code == 200
    assert update_resp.json()["full_name"] == "Updated Name"

    # Soft-deactivate account
    delete_resp = client.delete("/api/v1/users/me", headers=headers)
    assert delete_resp.status_code == 200
    assert delete_resp.json()["is_active"] is False

    # Existing JWT and login must now be rejected
    assert client.get("/api/v1/users/me", headers=headers).status_code == 401
    assert _login_user(unique_email).status_code == 401

    # Record must still exist in DB (soft deactivation preserves financial records)
    db = SessionLocal()
    try:
        db_user = db.query(User).filter(User.email == unique_email).first()
        assert db_user is not None
        assert db_user.is_active is False
    finally:
        db.close()


def test_httponly_cookie_login_access_and_logout(unique_email):
    _register_user(unique_email)
    cookie_client = TestClient(app)

    login_resp = cookie_client.post(
        "/api/v1/auth/login",
        json={"email": unique_email, "password": STRONG_PASSWORD},
    )
    assert login_resp.status_code == 200
    set_cookie = login_resp.headers.get("set-cookie", "")
    assert "access_token=" in set_cookie
    assert "HttpOnly" in set_cookie

    # Access protected route using ONLY the HttpOnly cookie (no Authorization header)
    me_resp = cookie_client.get("/api/v1/users/me")
    assert me_resp.status_code == 200
    assert me_resp.json()["email"] == unique_email

    # Logout clears cookie
    logout_resp = cookie_client.post("/api/v1/auth/logout")
    assert logout_resp.status_code == 200
    assert cookie_client.get("/api/v1/users/me").status_code == 401
