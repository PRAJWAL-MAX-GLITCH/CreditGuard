import logging
from collections.abc import Generator

from sqlalchemy import create_engine, text
from sqlalchemy.engine import Engine
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import settings
from app.database.base import Base

logger = logging.getLogger(__name__)


def _normalize_database_url(url: str) -> str:
    """Ensure SQLAlchemy 2.1+ uses the installed psycopg2 driver."""
    if url.startswith("postgresql://"):
        return url.replace("postgresql://", "postgresql+psycopg2://", 1)
    if url.startswith("postgres://"):
        return url.replace("postgres://", "postgresql+psycopg2://", 1)
    return url


def _build_engine() -> Engine | None:
    """Create the SQLAlchemy engine from DATABASE_URL if configured."""
    if not settings.DATABASE_URL:
        logger.warning("DATABASE_URL is not configured. Database features are unavailable.")
        return None

    return create_engine(
        _normalize_database_url(settings.DATABASE_URL),
        echo=settings.DB_ECHO,
        pool_pre_ping=True,
    )


engine: Engine | None = _build_engine()

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency providing a reusable, safely closed database session."""
    if engine is None:
        raise RuntimeError("Database is not configured. Please set DATABASE_URL in .env.")

    db = SessionLocal()
    try:
        yield db
    except SQLAlchemyError:
        db.rollback()
        raise
    finally:
        db.close()


def check_db_connection() -> tuple[bool, str]:
    """Verify live connectivity to PostgreSQL using SELECT 1.

    Returns:
        (is_connected, message) tuple without exposing sensitive credentials.
    """
    if engine is None:
        return False, "DATABASE_URL is not configured in the environment."

    try:
        with engine.connect() as connection:
            connection.execute(text("SELECT 1"))
        return True, "Successfully connected to PostgreSQL database."
    except SQLAlchemyError as exc:
        logger.error("PostgreSQL connection check failed: %s", exc.__class__.__name__)
        return False, f"Failed to connect to PostgreSQL ({exc.__class__.__name__}). Verify database exists and DATABASE_URL credentials are correct."


def init_db() -> None:
    """Initialize database tables from registered SQLAlchemy models.

    Note: For production and schema evolution, prefer Alembic migrations
    (`alembic upgrade head`).
    """
    if engine is None:
        raise RuntimeError("Database is not configured. Please set DATABASE_URL in .env.")

    # Import models so SQLAlchemy registers metadata before creating tables
    import app.models  # noqa: F401

    Base.metadata.create_all(bind=engine)
