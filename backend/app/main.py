import logging

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.api.ai import router as ai_router
from app.api.auth import router as auth_router
from app.api.cards import router as cards_router
from app.api.dashboard import router as dashboard_router
from app.api.health import router as health_router
from app.api.notifications import router as notifications_router
from app.api.payments import router as payments_router
from app.api.reminders import router as reminders_router
from app.api.users import router as users_router
from app.core.config import settings

logging.basicConfig(
    level=logging.DEBUG if settings.DEBUG else logging.INFO,
    format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
)
logger = logging.getLogger("creditguard")

is_production = settings.APP_ENV.lower() == "production"

app = FastAPI(
    title=settings.APP_NAME,
    version=settings.APP_VERSION,
    description="Backend API for CreditGuard - Smart Payment Protection.",
    debug=settings.DEBUG and not is_production,
    docs_url=None if is_production else "/docs",
    redoc_url=None if is_production else "/redoc",
)

# Configure CORS for configured frontend origins
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    """Attach standard defensive HTTP security headers to every response."""
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    return response


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    """Prevent leaking internal stack traces to clients on unexpected errors."""
    logger.error("Unhandled error on %s %s: %s", request.method, request.url.path, exc.__class__.__name__)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected internal server error occurred."},
    )


# Register API routers
app.include_router(health_router)
app.include_router(auth_router)
app.include_router(users_router)
app.include_router(cards_router)
app.include_router(payments_router)
app.include_router(dashboard_router)
app.include_router(reminders_router)
app.include_router(notifications_router)
app.include_router(ai_router)


@app.get("/", tags=["Root"])
def read_root():
    """Root endpoint returning basic API metadata."""
    return {
        "message": f"Welcome to {settings.APP_NAME}",
        "tagline": "Never miss a payment. Build healthier credit habits.",
        "version": settings.APP_VERSION,
        "docs": None if is_production else "/docs",
        "health": "/health",
        "database_health": "/health/database",
    }
