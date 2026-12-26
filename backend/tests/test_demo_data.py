from decimal import Decimal
import uuid

from fastapi.testclient import TestClient

from app.database.connection import SessionLocal
from app.database.seed_demo import (
    DEMO_USER_EMAIL,
    DEMO_USER_PASSWORD,
    clear_demo_data,
    seed_demo_data,
)
from app.main import app
from app.models.credit_card import CreditCard
from app.models.payment import Payment
from app.models.user import User

client = TestClient(app)


def test_demo_seed_idempotency_calculations_isolation_and_safe_reset():
    # Create a separate normal user to prove isolation and safe reset
    normal_email = f"real_user_{uuid.uuid4().hex[:8]}@example.com"
    normal_pw = "StrongPassword@123"
    reg = client.post(
        "/api/v1/auth/register",
        json={
            "full_name": "Real User",
            "email": normal_email,
            "password": normal_pw,
            "confirm_password": normal_pw,
        },
    )
    assert reg.status_code == 201
    normal_token = client.post(
        "/api/v1/auth/login",
        json={"email": normal_email, "password": normal_pw},
    ).json()["access_token"]
    normal_headers = {"Authorization": f"Bearer {normal_token}"}

    db = SessionLocal()
    try:
        # 1. Seed fresh demo data
        clear_demo_data(db)
        first = seed_demo_data(db)
        assert first["user_created"] is True
        assert first["cards_created"] == 3
        assert first["payments_created"] == 10
        assert first["reminders_created"] == 4
        assert first["notifications_created"] == 3

        # 2. Running seeder a second time creates 0 duplicates
        second = seed_demo_data(db)
        assert second["user_created"] is False
        assert second["cards_created"] == 0
        assert second["payments_created"] == 0
        assert second["reminders_created"] == 0
        assert second["notifications_created"] == 0

        # 3. Login as demo user and verify exact expected dashboard calculations
        demo_token = client.post(
            "/api/v1/auth/login",
            json={"email": DEMO_USER_EMAIL, "password": DEMO_USER_PASSWORD},
        ).json()["access_token"]
        demo_headers = {"Authorization": f"Bearer {demo_token}"}

        summary = client.get("/api/v1/dashboard/summary", headers=demo_headers).json()
        assert summary["total_cards"] == 3
        assert Decimal(summary["total_credit_limit"]) == Decimal("200000.00")
        assert Decimal(summary["total_outstanding"]) == Decimal("42500.00")
        assert Decimal(summary["available_credit"]) == Decimal("157500.00")
        assert Decimal(summary["utilization_percentage"]) == Decimal("21.25")

        # 4 & 5. Normal user sees 0 cards and 0 payments (complete isolation)
        normal_summary = client.get(
            "/api/v1/dashboard/summary", headers=normal_headers
        ).json()
        assert normal_summary["total_cards"] == 0
        assert Decimal(normal_summary["total_credit_limit"]) == Decimal("0.00")

        demo_cards = client.get("/api/v1/cards/", headers=demo_headers).json()
        first_card_id = demo_cards[0]["id"]
        assert client.get(f"/api/v1/cards/{first_card_id}", headers=normal_headers).status_code == 404

        # 6. Payment changes update dashboard statistics
        demo_payments = client.get("/api/v1/payments/", headers=demo_headers).json()
        hdfc_bill = next(
            p for p in demo_payments if p["payment_title"] == "HDFC Millennia Statement Due"
        )
        mark_resp = client.post(
            f"/api/v1/payments/{hdfc_bill['id']}/mark-paid", headers=demo_headers
        )
        assert mark_resp.status_code == 200

        updated_summary = client.get(
            "/api/v1/dashboard/summary", headers=demo_headers
        ).json()
        assert Decimal(updated_summary["total_outstanding"]) == Decimal("17500.00")
        assert Decimal(updated_summary["available_credit"]) == Decimal("182500.00")

        # 7. Safe reset deletes ONLY demo user records and leaves normal user intact
        assert clear_demo_data(db) is True
        assert db.query(User).filter(User.email == DEMO_USER_EMAIL).first() is None
        assert db.query(User).filter(User.email == normal_email).first() is not None

        # Re-seed clean demo data so app is ready for demo use immediately
        reseed = seed_demo_data(db)
        assert reseed["cards_created"] == 3
    finally:
        # Clean up temporary test normal user only
        normal_user = db.query(User).filter(User.email == normal_email).first()
        if normal_user is not None:
            db.delete(normal_user)
            db.commit()
        db.close()
