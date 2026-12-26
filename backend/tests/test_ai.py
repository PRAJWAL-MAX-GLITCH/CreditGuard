from datetime import date, timedelta
from unittest.mock import patch
import uuid

import pytest
from fastapi.testclient import TestClient

from app.ai.chat_service import reset_rate_limits
from app.core.config import settings
from app.database.connection import SessionLocal
from app.main import app
from app.models.user import User

client = TestClient(app)
STRONG_PASSWORD = "StrongPassword@123"


def _create_user(label: str):
    email = f"p7_{label}_{uuid.uuid4().hex[:8]}@example.com"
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
    token = client.post(
        "/api/v1/auth/login",
        json={"email": email, "password": STRONG_PASSWORD},
    ).json()["access_token"]
    return email, {"Authorization": f"Bearer {token}"}


@pytest.fixture
def two_users():
    reset_rate_limits()
    u_a = _create_user("a")
    u_b = _create_user("b")
    yield u_a, u_b
    reset_rate_limits()
    db = SessionLocal()
    try:
        for email, _ in (u_a, u_b):
            user = db.query(User).filter(User.email == email).first()
            if user is not None:
                db.delete(user)
        db.commit()
    finally:
        db.close()


def test_ai_handles_empty_financial_records_and_general_questions(two_users):
    (_, headers_a), _ = two_users

    # Insights on empty data
    insights_resp = client.get("/api/v1/ai/insights", headers=headers_a)
    assert insights_resp.status_code == 200
    data = insights_resp.json()
    assert data["analysis"]["has_financial_data"] is False
    assert data["utilization_insight"]["category"] == "No Active Cards"
    assert len(data["recommendations"]) >= 1

    # General question on empty data
    chat_resp = client.post(
        "/api/v1/ai/chat",
        headers=headers_a,
        json={"message": "How can I develop healthier credit habits?"},
    )
    assert chat_resp.status_code == 200
    body = chat_resp.json()
    assert "conversation_id" in body
    assert "education" in body["answer"].lower()


def test_ai_analyzes_real_data_utilization_and_unavailable_llm_fallback(two_users):
    (_, headers_a), _ = two_users

    # Add card with 60% utilization (above 50% threshold)
    card_resp = client.post(
        "/api/v1/cards/",
        headers=headers_a,
        json={
            "card_name": "Sapphire Card",
            "bank_name": "HDFC Bank",
            "credit_limit": "100000.00",
            "current_outstanding": "60000.00",
            "billing_date": 5,
            "due_date": 25,
        },
    )
    assert card_resp.status_code == 201

    # Add overdue payment
    past_due = (date.today() - timedelta(days=3)).isoformat()
    client.post(
        "/api/v1/payments/",
        headers=headers_a,
        json={
            "payment_title": "Home Loan EMI",
            "amount": "15000.00",
            "payment_type": "EMI",
            "due_date": past_due,
        },
    )

    # Verify insights reflect actual 60% utilization & overdue recommendation
    insights = client.get("/api/v1/ai/insights", headers=headers_a).json()
    assert insights["analysis"]["utilization_percentage"] == "60.00"
    assert insights["utilization_insight"]["level"] == "high"
    categories = {r["category"] for r in insights["recommendations"]}
    assert "utilization" in categories
    assert "overdue" in categories

    # Simulate external LLM outage -> must gracefully fall back without 500 error
    with patch("app.ai.chat_service.generate_llm_response", return_value=None):
        chat_resp = client.post(
            "/api/v1/ai/chat",
            headers=headers_a,
            json={"message": "Why is my credit utilization high?"},
        )
    assert chat_resp.status_code == 200
    assert "60.00%" in chat_resp.json()["answer"]


def test_chat_history_storage_cross_user_isolation_and_rate_limit(two_users):
    (_, headers_a), (_, headers_b) = two_users

    # First chat creates conversation
    resp1 = client.post(
        "/api/v1/ai/chat",
        headers=headers_a,
        json={"message": "What payments are due this month?"},
    )
    assert resp1.status_code == 200
    conv_id = resp1.json()["conversation_id"]

    # Follow-up in same conversation
    resp2 = client.post(
        "/api/v1/ai/chat",
        headers=headers_a,
        json={
            "message": "Explain my payment history.",
            "conversation_id": conv_id,
        },
    )
    assert resp2.status_code == 200
    assert resp2.json()["conversation_id"] == conv_id

    # Conversation history stored with 4 messages (2 user, 2 assistant)
    convs = client.get("/api/v1/ai/conversations", headers=headers_a).json()
    assert len(convs) == 1
    detail = client.get(f"/api/v1/ai/conversations/{conv_id}", headers=headers_a).json()
    assert len(detail["messages"]) == 4

    # Cross-user isolation: User B cannot view, continue, or delete User A's conversation
    assert client.get(f"/api/v1/ai/conversations/{conv_id}", headers=headers_b).status_code == 404
    assert (
        client.post(
            "/api/v1/ai/chat",
            headers=headers_b,
            json={"message": "Peek", "conversation_id": conv_id},
        ).status_code
        == 404
    )
    assert client.delete(f"/api/v1/ai/conversations/{conv_id}", headers=headers_b).status_code == 404

    # Rate limit enforcement
    original_limit = settings.AI_RATE_LIMIT_PER_MINUTE
    try:
        settings.AI_RATE_LIMIT_PER_MINUTE = 2
        reset_rate_limits()
        assert (
            client.post("/api/v1/ai/chat", headers=headers_a, json={"message": "One"}).status_code
            == 200
        )
        assert (
            client.post("/api/v1/ai/chat", headers=headers_a, json={"message": "Two"}).status_code
            == 200
        )
        limited = client.post(
            "/api/v1/ai/chat", headers=headers_a, json={"message": "Three"}
        )
        assert limited.status_code == 429
    finally:
        settings.AI_RATE_LIMIT_PER_MINUTE = original_limit

    # User A can delete own conversation
    assert client.delete(f"/api/v1/ai/conversations/{conv_id}", headers=headers_a).status_code == 200
    assert client.get(f"/api/v1/ai/conversations/{conv_id}", headers=headers_a).status_code == 404
