import os
from pathlib import Path
from dotenv import load_dotenv

# Load environment variables from backend/.env if it exists
BASE_DIR = Path(__file__).resolve().parent.parent.parent
load_dotenv(BASE_DIR / ".env")


class Settings:
    """Central application configuration loaded from environment variables."""

    def __init__(self) -> None:
        self.APP_NAME: str = os.getenv("APP_NAME", "CreditGuard API")
        self.APP_VERSION: str = os.getenv("APP_VERSION", "0.1.0")
        self.APP_ENV: str = os.getenv("APP_ENV", "development")
        self.DEBUG: bool = os.getenv("DEBUG", "true").lower() == "true"

        self.HOST: str = os.getenv("HOST", "127.0.0.1")
        self.PORT: int = int(os.getenv("PORT", "8000"))

        raw_origins = os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173",
        )
        self.CORS_ORIGINS: list[str] = [
            origin.strip() for origin in raw_origins.split(",") if origin.strip()
        ]

        # Database configuration (PostgreSQL via SQLAlchemy)
        # Never hardcode real credentials; set DATABASE_URL in backend/.env
        self.DATABASE_URL: str | None = os.getenv("DATABASE_URL")
        self.DB_ECHO: bool = os.getenv("DB_ECHO", "false").lower() == "true"

        # JWT authentication configuration (never hardcode secret keys)
        self.JWT_SECRET_KEY: str | None = os.getenv("JWT_SECRET_KEY")
        self.JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
        self.ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
            os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "30")
        )
        self.COOKIE_SECURE: bool = os.getenv("COOKIE_SECURE", "false").lower() == "true"

        # Celery & Redis configuration
        self.REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
        self.CELERY_BROKER_URL: str = os.getenv("CELERY_BROKER_URL", self.REDIS_URL)
        self.CELERY_RESULT_BACKEND: str = os.getenv("CELERY_RESULT_BACKEND", self.REDIS_URL)

        # SMTP email notification configuration (never hardcode credentials)
        self.SMTP_HOST: str | None = os.getenv("SMTP_HOST")
        self.SMTP_PORT: int = int(os.getenv("SMTP_PORT", "587"))
        self.SMTP_USER: str | None = os.getenv("SMTP_USER")
        self.SMTP_PASSWORD: str | None = os.getenv("SMTP_PASSWORD")
        self.SMTP_FROM_EMAIL: str = os.getenv(
            "SMTP_FROM_EMAIL", "no-reply@creditguard.local"
        )
        self.SMTP_USE_TLS: bool = os.getenv("SMTP_USE_TLS", "true").lower() == "true"

        # AI Assistant / LLM Provider configuration (never hardcode API keys)
        self.LLM_PROVIDER: str = os.getenv("LLM_PROVIDER", "local").lower()
        self.LLM_API_KEY: str | None = os.getenv("LLM_API_KEY")
        self.LLM_MODEL: str = os.getenv("LLM_MODEL", "gpt-4o-mini")
        self.LLM_BASE_URL: str | None = os.getenv("LLM_BASE_URL")
        self.LLM_TIMEOUT_SECONDS: float = float(
            os.getenv("LLM_TIMEOUT_SECONDS", "15")
        )
        self.AI_RATE_LIMIT_PER_MINUTE: int = int(
            os.getenv("AI_RATE_LIMIT_PER_MINUTE", "20")
        )


settings = Settings()
