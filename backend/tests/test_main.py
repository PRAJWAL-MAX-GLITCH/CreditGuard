from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)


def test_read_root():
    response = client.get("/")
    assert response.status_code == 200
    data = response.json()
    assert "message" in data
    assert "CreditGuard" in data["message"]
    assert data["docs"] == "/docs"


def test_health_check():
    response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert "service" in data
    assert "version" in data
    assert "timestamp" in data


def test_database_health_failure_response(monkeypatch):
    monkeypatch.setattr(
        "app.api.health.check_db_connection",
        lambda: (False, "Failed to connect to PostgreSQL (OperationalError)."),
    )
    response = client.get("/health/database")
    assert response.status_code == 503
    data = response.json()
    assert data["status"] == "error"
    assert data["database"] == "postgresql"
    assert data["connected"] is False
    assert "Failed to connect" in data["message"]


def test_database_health_success_response(monkeypatch):
    monkeypatch.setattr(
        "app.api.health.check_db_connection",
        lambda: (True, "Successfully connected to PostgreSQL database."),
    )
    response = client.get("/health/database")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["database"] == "postgresql"
    assert data["connected"] is True


def test_orm_models_registered():
    from app.database.base import Base
    import app.models  # noqa: F401

    expected_tables = {"users", "credit_cards", "payments", "reminders"}
    assert expected_tables.issubset(set(Base.metadata.tables.keys()))


def test_security_headers_present():
    response = client.get("/health")
    assert response.status_code == 200
    assert response.headers.get("x-content-type-options") == "nosniff"
    assert response.headers.get("x-frame-options") == "DENY"
    assert response.headers.get("referrer-policy") == "strict-origin-when-cross-origin"
