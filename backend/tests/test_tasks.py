"""Tests for Celery task helper logic and scheduled task queries."""

import asyncio
from datetime import UTC, datetime
from unittest.mock import AsyncMock, MagicMock, patch

from app.models.background_task import TaskStatus

# ── BackgroundTaskRepository helpers ─────────────────────────────────────────


def make_bg_task(status=TaskStatus.pending, assessment_id=None, child_id=None):
    import uuid

    t = MagicMock()
    t.id = uuid.uuid4()
    t.status = status
    t.assessment_id = assessment_id or uuid.uuid4()
    t.child_id = child_id or uuid.uuid4()
    t.task_name = "score_and_recommend"
    t.payload = {}
    t.error = None
    t.result = None
    t.created_at = datetime.now(UTC)
    return t


# ── TaskStatus enum ───────────────────────────────────────────────────────────


def test_task_status_values():
    assert TaskStatus.pending == "pending"
    assert TaskStatus.started == "started"
    assert TaskStatus.success == "success"
    assert TaskStatus.failure == "failure"
    assert TaskStatus.retry == "retry"


def test_task_status_is_str():
    for s in TaskStatus:
        assert isinstance(s.value, str)


# ── Worker configuration ──────────────────────────────────────────────────────


def test_celery_app_has_beat_schedule():
    from app.worker import celery_app

    schedule = celery_app.conf.beat_schedule
    assert "daily-pattern-detection" in schedule
    assert "weekly-nudges" in schedule
    assert "monthly-progress-summaries" in schedule


def test_beat_schedule_task_names():
    from app.worker import celery_app

    schedule = celery_app.conf.beat_schedule
    assert (
        schedule["daily-pattern-detection"]["task"]
        == "app.tasks.scheduled_tasks.run_daily_pattern_detection"
    )
    assert schedule["weekly-nudges"]["task"] == "app.tasks.scheduled_tasks.send_weekly_nudges"
    assert (
        schedule["monthly-progress-summaries"]["task"]
        == "app.tasks.scheduled_tasks.send_monthly_progress_summaries"
    )


def test_celery_task_track_started():
    from app.worker import celery_app

    assert celery_app.conf.task_track_started is True


def test_celery_acks_late():
    from app.worker import celery_app

    assert celery_app.conf.task_acks_late is True


# ── Task registration ─────────────────────────────────────────────────────────


def test_score_and_recommend_task_registered():
    from app.tasks.assessment_tasks import score_and_recommend  # noqa: F401
    from app.worker import celery_app

    assert "app.tasks.assessment_tasks.score_and_recommend" in celery_app.tasks


def test_scheduled_tasks_registered():
    from app.tasks.scheduled_tasks import (  # noqa: F401
        run_daily_pattern_detection,
        send_monthly_progress_summaries,
        send_weekly_nudges,
    )
    from app.worker import celery_app

    assert "app.tasks.scheduled_tasks.run_daily_pattern_detection" in celery_app.tasks
    assert "app.tasks.scheduled_tasks.send_weekly_nudges" in celery_app.tasks
    assert "app.tasks.scheduled_tasks.send_monthly_progress_summaries" in celery_app.tasks


def test_score_and_recommend_max_retries():
    from app.tasks.assessment_tasks import score_and_recommend

    assert score_and_recommend.max_retries == 3


# ── _daily_pattern_detection helper logic ─────────────────────────────────────


def test_daily_pattern_detection_returns_count():
    from app.tasks.scheduled_tasks import _daily_pattern_detection

    mock_child_ids = ["id1", "id2"]

    with patch("app.database.AsyncSessionLocal") as mock_session_cls:
        mock_db = AsyncMock()
        mock_db.__aenter__ = AsyncMock(return_value=mock_db)
        mock_db.__aexit__ = AsyncMock(return_value=False)
        mock_session_cls.return_value = mock_db

        mock_result = MagicMock()
        mock_result.scalars.return_value.all.return_value = mock_child_ids
        mock_db.execute = AsyncMock(return_value=mock_result)

        with patch("app.repositories.journal_repository.PatternRepository") as mock_pr:
            mock_pr.return_value.detect_and_upsert = AsyncMock(return_value=[])
            result = asyncio.run(_daily_pattern_detection())

    assert "children_processed" in result
    assert isinstance(result["children_processed"], int)


def test_daily_pattern_detection_handles_per_child_errors():
    from app.tasks.scheduled_tasks import _daily_pattern_detection

    with patch("app.database.AsyncSessionLocal") as mock_session_cls:
        mock_db = AsyncMock()
        mock_db.__aenter__ = AsyncMock(return_value=mock_db)
        mock_db.__aexit__ = AsyncMock(return_value=False)
        mock_session_cls.return_value = mock_db

        mock_result = MagicMock()
        mock_result.scalars.return_value.all.return_value = ["id1"]
        mock_db.execute = AsyncMock(return_value=mock_result)

        with patch("app.repositories.journal_repository.PatternRepository") as mock_pr:
            mock_pr.return_value.detect_and_upsert = AsyncMock(side_effect=RuntimeError("DB error"))
            result = asyncio.run(_daily_pattern_detection())

    # Should not raise; failed children are logged and skipped
    assert result["children_processed"] == 0


# ── _weekly_nudges helper logic ───────────────────────────────────────────────


def test_weekly_nudges_returns_count():
    from app.tasks.scheduled_tasks import _weekly_nudges

    with patch("app.database.AsyncSessionLocal") as mock_session_cls:
        mock_db = AsyncMock()
        mock_db.__aenter__ = AsyncMock(return_value=mock_db)
        mock_db.__aexit__ = AsyncMock(return_value=False)
        mock_session_cls.return_value = mock_db

        mock_result = MagicMock()
        mock_result.scalars.return_value.all.return_value = ["child_1", "child_2"]
        mock_db.execute = AsyncMock(return_value=mock_result)

        result = asyncio.run(_weekly_nudges())

    assert result == {"nudge_candidates": 2}


# ── _monthly_progress_summaries helper logic ──────────────────────────────────


def test_monthly_progress_summaries_returns_count():
    from app.tasks.scheduled_tasks import _monthly_progress_summaries

    with patch("app.database.AsyncSessionLocal") as mock_session_cls:
        mock_db = AsyncMock()
        mock_db.__aenter__ = AsyncMock(return_value=mock_db)
        mock_db.__aexit__ = AsyncMock(return_value=False)
        mock_session_cls.return_value = mock_db

        mock_result = MagicMock()
        mock_result.scalars.return_value.all.return_value = ["child_a", "child_b", "child_c"]
        mock_db.execute = AsyncMock(return_value=mock_result)

        result = asyncio.run(_monthly_progress_summaries())

    assert result == {"summaries_eligible": 3}


# ── TaskAcceptedOut / TaskStatusOut schemas ───────────────────────────────────


def test_task_accepted_out_defaults():
    import uuid

    from app.schemas.assessment import TaskAcceptedOut

    out = TaskAcceptedOut(task_id=uuid.uuid4())
    assert out.status == "pending"
    assert "Poll" in out.message


def test_task_status_out_fields():
    import uuid

    from app.schemas.assessment import TaskStatusOut

    out = TaskStatusOut(
        task_id=uuid.uuid4(),
        assessment_id=uuid.uuid4(),
        status="success",
        created_at=datetime.now(UTC),
    )
    assert out.status == "success"
    assert out.error is None
