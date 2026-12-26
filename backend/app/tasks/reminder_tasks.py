import logging

from sqlalchemy.exc import SQLAlchemyError

from app.core.celery_app import celery_app
from app.database.connection import SessionLocal
from app.services.reminder_service import (
    generate_all_reminders,
    process_due_reminders,
)

logger = logging.getLogger(__name__)


@celery_app.task(
    bind=True,
    autoretry_for=(SQLAlchemyError, ConnectionError),
    retry_backoff=True,
    max_retries=3,
)
def generate_reminders_task(self) -> dict:
    """Periodic Celery task to generate smart reminders for active users."""
    db = SessionLocal()
    try:
        created = generate_all_reminders(db)
        logger.info("generate_reminders_task created %s reminder(s).", created)
        return {"created": created}
    except Exception:
        db.rollback()
        logger.exception("generate_reminders_task failed.")
        raise
    finally:
        db.close()


@celery_app.task(
    bind=True,
    autoretry_for=(SQLAlchemyError, ConnectionError),
    retry_backoff=True,
    max_retries=3,
)
def process_due_reminders_task(self) -> dict:
    """Periodic Celery task to dispatch due reminders via in-app/email channels."""
    db = SessionLocal()
    try:
        summary = process_due_reminders(db)
        logger.info("process_due_reminders_task summary: %s", summary)
        return summary
    except Exception:
        db.rollback()
        logger.exception("process_due_reminders_task failed.")
        raise
    finally:
        db.close()
