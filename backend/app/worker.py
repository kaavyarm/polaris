from celery import Celery
from celery.schedules import crontab

from app.config import settings

celery_app = Celery(
    "polaris",
    broker=settings.redis_url,
    backend=settings.redis_url,
    include=["app.tasks.assessment_tasks", "app.tasks.scheduled_tasks"],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    worker_prefetch_multiplier=1,
    task_default_queue="celery",
)

celery_app.conf.beat_schedule = {
    "daily-pattern-detection": {
        "task": "app.tasks.scheduled_tasks.run_daily_pattern_detection",
        "schedule": crontab(hour=0, minute=0),
    },
    "weekly-nudges": {
        "task": "app.tasks.scheduled_tasks.send_weekly_nudges",
        "schedule": crontab(hour=9, minute=0, day_of_week=1),
    },
    "monthly-progress-summaries": {
        "task": "app.tasks.scheduled_tasks.send_monthly_progress_summaries",
        "schedule": crontab(hour=8, minute=0, day_of_month=1),
    },
}
