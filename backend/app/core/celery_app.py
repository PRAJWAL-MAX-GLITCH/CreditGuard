from celery import Celery
from celery.schedules import crontab

from app.core.config import settings

celery_app = Celery(
    "creditguard",
    broker=settings.CELERY_BROKER_URL,
    backend=settings.CELERY_RESULT_BACKEND,
    include=["app.tasks.reminder_tasks"],
)

celery_app.conf.update(
    timezone="UTC",
    enable_utc=True,
    task_serializer="json",
    result_serializer="json",
    accept_content=["json"],
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    beat_schedule={
        "generate-smart-reminders-hourly": {
            "task": "app.tasks.reminder_tasks.generate_reminders_task",
            "schedule": crontab(minute=0),
        },
        "process-due-reminders-every-15-min": {
            "task": "app.tasks.reminder_tasks.process_due_reminders_task",
            "schedule": crontab(minute="*/15"),
        },
    },
)
