from datetime import datetime, timezone
from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.database.connection import check_db_connection

router = APIRouter(tags=["Health"])


@router.get("/health")
def health_check():
    """Return service health metadata for monitoring and frontend connectivity checks."""
    return {
        "status": "ok",
        "service": settings.APP_NAME,
        "version": settings.APP_VERSION,
        "environment": settings.APP_ENV,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }


@router.get("/health/database")
def database_health_check():
    """Verify live connectivity to the PostgreSQL database."""
    is_connected, message = check_db_connection()
    payload = {
        "status": "ok" if is_connected else "error",
        "database": "postgresql",
        "connected": is_connected,
        "message": message,
        "timestamp": datetime.now(timezone.utc).isoformat(),
    }
    status_code = 200 if is_connected else 503
    return JSONResponse(status_code=status_code, content=payload)
