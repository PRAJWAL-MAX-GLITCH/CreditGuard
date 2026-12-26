from datetime import date, timedelta
from decimal import Decimal
import uuid

import pytest
from fastapi.testclient import TestClient

from app.database.connection import SessionLocal
from app.main import app
from app.models.user import User

client = TestClient(app)
STRONG_PASSWORD = "StrongPassword@123"


def _create_authenticated_user(label: str):
    email = f"p4_{label}_{uuid.uuid4().hex[:8]}@example.com"
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": f"User {label}",
            "email": email,
            "password": STRONG_PASSWORD,
            "confirm_password": STRONG_PASSWORD,
        },
    )
    assert reg.status_code == 201
    login = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": STRONG_PASSWORD},
    )
    assert login.status_code == 200
    token = login.json()["access_token"]
    return email, {"Authorization": f"Bearer {token}"}


@pytest.fixture
def two_users():
    email_a, headers_a = _create_authenticated_user("a")
    email_b, headers_b = _create_authenticated_user("b")
    yield (email_a, headers_a), (email_b, headers_b)
    db = SessionLocal()
    try:
        for email in (email_a, email_b):
            user = db.query(User).filter(User.email == email).first()
            if user is not None:
                db.delete(user)
        db.commit()
    finally:
        db.close()


def test_credit_card_crud_and_validation(two_users):
    (_, headers_a), (_, headers_b) = two_users

    # Reject invalid credit limits
    bad_zero = client.post(
        "/api/v1/cards/",
        headers=headers_a,
        json={
            "card_name": "Invalid Zero",
            "bank_name": "Test Bank",
            "credit_limit": "0.00",
            "current_outstanding": "0.00",
            "billing_date": 5,
            "due_date": 25,
        },
    )
    assert bad_zero.status_code == 422

    bad_over = client.post(
        "/api/v1/cards/",
        headers=headers_a,
        json={
            "card_name": "Over Limit",
            "bank_name": "Test Bank",
            "credit_limit": "10000.00",
            "current_outstanding": "15000.00",
            "billing_date": 5,
            "due_date": 25,
        },
    )
    assert bad_over.status_code == 422

    # 1. Create card
    create_resp = client.post(
        "/api/v1/cards/",
        headers=headers_a,
        json={
            "card_name": "Millennia Card",
            "bank_name": "HDFC Bank",
            "credit_limit": "100000.00",
            "current_outstanding": "25000.00",
            "billing_date": 10,
            "due_date": 28,
        },
    )
    assert create_resp.status_code == 201
    card = create_resp.json()
    card_id = card["id"]
    assert Decimal(card["available_credit"]) == Decimal("75000.00")
    assert Decimal(card["utilization_percentage"]) == Decimal("25.00")

    # 2. List cards
    list_resp = client.get("/api/v1/cards/", headers=headers_a)
    assert list_resp.status_code == 200
    assert len(list_resp.json()) == 1

    # 3. Update card
    update_resp = client.put(
        f"/api/v1/cards/{card_id}",
        headers=headers_a,
        json={"current_outstanding": "30000.00"},
    )
    assert update_resp.status_code == 200
    assert Decimal(update_resp.json()["available_credit"]) == Decimal("70000.00")
    assert Decimal(update_resp.json()["utilization_percentage"]) == Decimal("30.00")

    # 11. Reject access to another user's card
    assert client.get(f"/api/v1/cards/{card_id}", headers=headers_b).status_code == 404
    assert (
        client.put(
            f"/api/v1/cards/{card_id}",
            headers=headers_b,
            json={"card_name": "Hijacked"},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/cards/{card_id}", headers=headers_b).status_code == 404


def test_payments_mark_paid_history_filters_and_dashboard(two_users):
    (_, headers_a), (_, headers_b) = two_users

    # Setup card with 50,000 limit and 20,000 outstanding
    card_resp = client.post(
        "/api/v1/cards/",
        headers=headers_a,
        json={
            "card_name": "Rewards Card",
            "bank_name": "ICICI Bank",
            "credit_limit": "50000.00",
            "current_outstanding": "20000.00",
            "billing_date": 5,
            "due_date": 25,
        },
    )
    assert card_resp.status_code == 201
    card_id = card_resp.json()["id"]

    today = date.today()
    future_due = (today + timedelta(days=10)).isoformat()
    past_due = (today - timedelta(days=5)).isoformat()

    # 5. Create credit card bill payment (8,000.50)
    pay1_resp = client.post(
        "/api/v1/payments/",
        headers=headers_a,
        json={
            "credit_card_id": card_id,
            "payment_title": "ICICI Statement Bill",
            "amount": "8000.50",
            "payment_type": "CREDIT_CARD",
            "due_date": future_due,
            "description": "Monthly card bill",
        },
    )
    assert pay1_resp.status_code == 201
    pay1_id = pay1_resp.json()["id"]
    assert pay1_resp.json()["payment_status"] == "PENDING"

    # Create overdue EMI payment (no card linked)
    pay2_resp = client.post(
        "/api/v1/payments/",
        headers=headers_a,
        json={
            "payment_title": "Laptop EMI",
            "amount": "4500.00",
            "payment_type": "EMI",
            "due_date": past_due,
        },
    )
    assert pay2_resp.status_code == 201
    assert pay2_resp.json()["payment_status"] == "OVERDUE"
    assert pay2_resp.json()["is_overdue"] is True

    # 11. Reject access to another user's payment
    assert client.get(f"/api/v1/payments/{pay1_id}", headers=headers_b).status_code == 404
    assert (
        client.post(f"/api/v1/payments/{pay1_id}/mark-paid", headers=headers_b).status_code
        == 404
    )

    # 12. Verify dashboard summary BEFORE marking paid
    dash_before = client.get("/api/v1/dashboard/summary", headers=headers_a)
    assert dash_before.status_code == 200
    d1 = dash_before.json()
    assert d1["total_cards"] == 1
    assert Decimal(d1["total_credit_limit"]) == Decimal("50000.00")
    assert Decimal(d1["total_outstanding"]) == Decimal("20000.00")
    assert Decimal(d1["available_credit"]) == Decimal("30000.00")
    assert Decimal(d1["utilization_percentage"]) == Decimal("40.00")
    assert d1["pending_payments_count"] == 1
    assert Decimal(d1["pending_payments_amount"]) == Decimal("8000.50")
    assert d1["overdue_payments_count"] == 1
    assert Decimal(d1["overdue_payments_amount"]) == Decimal("4500.00")

    # 6. Mark payment as paid
    mark_paid = client.post(f"/api/v1/payments/{pay1_id}/mark-paid", headers=headers_a)
    assert mark_paid.status_code == 200
    assert mark_paid.json()["payment_status"] == "PAID"
    assert mark_paid.json()["paid_at"] is not None

    # 7. Prevent duplicate payment recording
    dup_mark = client.post(f"/api/v1/payments/{pay1_id}/mark-paid", headers=headers_a)
    assert dup_mark.status_code == 409

    # 8. Verify linked credit card outstanding balance updated atomically (20000 - 8000.50 = 11999.50)
    updated_card = client.get(f"/api/v1/cards/{card_id}", headers=headers_a).json()
    assert Decimal(updated_card["current_outstanding"]) == Decimal("11999.50")
    assert Decimal(updated_card["available_credit"]) == Decimal("38000.50")

    # 9 & 10. Payment history + filtering + pagination
    hist = client.get("/api/v1/payments/history?page=1&page_size=10", headers=headers_a)
    assert hist.status_code == 200
    assert hist.json()["total"] == 2
    assert hist.json()["total_pages"] == 1

    hist_paid = client.get(
        "/api/v1/payments/history?payment_status=PAID", headers=headers_a
    )
    assert hist_paid.status_code == 200
    assert hist_paid.json()["total"] == 1
    assert hist_paid.json()["items"][0]["id"] == pay1_id

    hist_emi = client.get(
        "/api/v1/payments/history?payment_type=EMI", headers=headers_a
    )
    assert hist_emi.status_code == 200
    assert hist_emi.json()["total"] == 1
    assert hist_emi.json()["items"][0]["payment_title"] == "Laptop EMI"
