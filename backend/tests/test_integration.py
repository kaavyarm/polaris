"""
Integration tests — require a real PostgreSQL database.

Run with:
  INTEGRATION_TESTS=1 DATABASE_URL=postgresql+asyncpg://... python -m pytest tests/test_integration.py -v

In CI these run automatically via the backend-integration job in ci.yml.
"""

import asyncio
import os
import subprocess
import sys
import uuid

import pytest
from fastapi.testclient import TestClient

INTEGRATION_TESTS = os.getenv("INTEGRATION_TESTS", "0") == "1"
skip = pytest.mark.skipif(not INTEGRATION_TESTS, reason="Set INTEGRATION_TESTS=1 to run")


# ── Fixtures ──────────────────────────────────────────────────────────────────


async def _create_user_and_token(email: str | None = None) -> tuple[uuid.UUID, str]:
    from sqlalchemy.ext.asyncio import AsyncSession, create_async_engine
    from sqlalchemy.pool import NullPool

    from app.config import settings
    from app.models.user import User
    from app.services.auth_service import _make_access_token

    # Own engine: the app's pool belongs to the TestClient's event loop, not this one
    engine = create_async_engine(settings.database_url, poolclass=NullPool)
    user = User(email=email or f"integration-{uuid.uuid4()}@test.polaris")
    async with AsyncSession(engine, expire_on_commit=False) as db:
        db.add(user)
        await db.commit()
    await engine.dispose()

    return user.id, _make_access_token(user.id)


@pytest.fixture(scope="module")
def auth_headers():
    if not INTEGRATION_TESTS:
        return {}
    _, token = asyncio.run(_create_user_and_token())
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def other_user_headers():
    if not INTEGRATION_TESTS:
        return {}
    _, token = asyncio.run(_create_user_and_token())
    return {"Authorization": f"Bearer {token}"}


@pytest.fixture(scope="module")
def client():
    from app.database import engine
    from app.main import app

    with TestClient(app, raise_server_exceptions=True) as c:
        yield c
        # Close pooled connections on the loop that opened them, before it goes away
        c.portal.call(engine.dispose)


@pytest.fixture(scope="module")
def child_id(client, auth_headers):
    if not INTEGRATION_TESTS:
        return None
    resp = client.post(
        "/children",
        json={"name": "Integration Test Child"},
        headers=auth_headers,
    )
    assert resp.status_code == 201
    return resp.json()["id"]


@pytest.fixture(scope="module")
def assessment_id(client, auth_headers, child_id):
    if not INTEGRATION_TESTS:
        return None
    resp = client.post(
        "/assessments",
        json={"child_id": child_id},
        headers=auth_headers,
    )
    assert resp.status_code == 201
    return resp.json()["id"]


# ── Health ────────────────────────────────────────────────────────────────────


@skip
def test_health(client):
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert "queue_depth" in body


# ── Auth — token validation ───────────────────────────────────────────────────


@skip
def test_unauthenticated_request_returns_401(client):
    resp = client.get("/children")
    assert resp.status_code == 401


@skip
def test_invalid_token_returns_401(client):
    resp = client.get("/children", headers={"Authorization": "Bearer bogus.token.here"})
    assert resp.status_code == 401


@skip
def test_magic_link_sign_in(client, monkeypatch):
    """Request a link, then verify and refresh the way frontend/src/services/api.js does."""
    from app.config import settings

    # Without a Resend key nothing is emailed and the API returns the token directly
    monkeypatch.setattr(settings, "resend_api_key", "")
    email = f"signin-{uuid.uuid4()}@example.com"
    requested = client.post("/auth/request", json={"email": email})
    assert requested.status_code == 202
    token = requested.json()["_dev_token"]

    verified = client.post("/auth/verify", params={"token": token})
    assert verified.status_code == 200
    headers = {"Authorization": f"Bearer {verified.json()['access_token']}"}
    assert client.get("/children", headers=headers).json() == []

    refresh = {"refresh_token": verified.json()["refresh_token"]}
    assert client.post("/auth/refresh", json=refresh).status_code == 200

    # Links are single-use
    assert client.post("/auth/verify", params={"token": token}).status_code == 401


# ── Admin ─────────────────────────────────────────────────────────────────────


@skip
def test_metrics_forbidden_for_regular_user(client, auth_headers):
    assert client.get("/admin/metrics", headers=auth_headers).status_code == 403


@skip
def test_metrics_allowed_for_listed_admin(client, monkeypatch):
    from app.config import settings

    email = f"admin-{uuid.uuid4()}@test.polaris"
    _, token = asyncio.run(_create_user_and_token(email))
    monkeypatch.setattr(settings, "admin_emails", f"someone@test.polaris, {email.upper()}")

    resp = client.get("/admin/metrics", headers={"Authorization": f"Bearer {token}"})
    assert resp.status_code == 200
    assert "onboarding" in resp.json()


# ── Children ──────────────────────────────────────────────────────────────────


@skip
def test_create_child(client, auth_headers, child_id):
    assert child_id is not None


@skip
def test_list_children(client, auth_headers, child_id):
    resp = client.get("/children", headers=auth_headers)
    assert resp.status_code == 200
    ids = [c["id"] for c in resp.json()]
    assert child_id in ids


@skip
def test_get_child(client, auth_headers, child_id):
    resp = client.get(f"/children/{child_id}", headers=auth_headers)
    assert resp.status_code == 200
    assert resp.json()["name"] == "Integration Test Child"


# ── Assessments ───────────────────────────────────────────────────────────────


@skip
def test_start_assessment(client, auth_headers, assessment_id):
    assert assessment_id is not None


@skip
def test_start_assessment_for_unknown_child_returns_404(client, auth_headers):
    resp = client.post(
        "/assessments",
        json={"child_id": str(uuid.uuid4())},
        headers=auth_headers,
    )
    assert resp.status_code == 404


@skip
def test_other_user_cannot_modify_assessment(client, other_user_headers, assessment_id):
    base = f"/assessments/{assessment_id}"
    responses = {"responses": [{"question_id": "sleep", "answer": "Rarely"}]}

    submit = client.post(f"{base}/responses", json=responses, headers=other_user_headers)
    complete = client.post(f"{base}/complete", headers=other_user_headers)
    domain = client.post(
        f"{base}/complete-domain",
        params={"domain": "Communication"},
        json={"0": "Rarely"},
        headers=other_user_headers,
    )
    assert [r.status_code for r in (submit, complete, domain)] == [404, 404, 404]


@skip
def test_submit_responses(client, auth_headers, assessment_id):
    responses = [
        {"question_id": "responds_to_name", "answer": "Sometimes"},
        {"question_id": "communicates_needs", "answer": "Gestures or pointing"},
        {"question_id": "simple_instructions", "answer": "Often"},
        {"question_id": "back_and_forth", "answer": "Rarely"},
        {"question_id": "eye_contact", "answer": "Sometimes"},
        {"question_id": "points_to_share", "answer": "Rarely"},
        {"question_id": "interest_children", "answer": "Sometimes"},
        {"question_id": "repetitive_behaviors", "answer": "Often"},
        {"question_id": "routine_change", "answer": "Almost always"},
        {"question_id": "frequent_meltdowns", "answer": "Often"},
        {"question_id": "sensory_sensitivity", "answer": "Often"},
        {"question_id": "sensory_seeking", "answer": "Sometimes"},
        {"question_id": "overwhelmed_busy", "answer": "Often"},
        {"question_id": "sleep", "answer": "Rarely"},
        {"question_id": "transitions", "answer": "Rarely"},
        {"question_id": "emotional_regulation", "answer": "Sometimes"},
    ]
    resp = client.post(
        f"/assessments/{assessment_id}/responses",
        json={"responses": responses},
        headers=auth_headers,
    )
    assert resp.status_code == 200


@skip
def test_complete_assessment_returns_202(client, auth_headers, assessment_id):
    resp = client.post(
        f"/assessments/{assessment_id}/complete",
        params={"main_concern": "Communication"},
        headers=auth_headers,
    )
    assert resp.status_code == 202
    body = resp.json()
    assert body["status"] == "pending"
    assert "task_id" in body


@skip
def test_task_status_returns_pending_or_success(client, auth_headers, assessment_id):
    resp = client.get(
        f"/assessments/{assessment_id}/task-status",
        headers=auth_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["status"] in ("pending", "started", "success", "retry", "failure")


@skip
def test_worker_scores_consecutive_assessments(client, auth_headers, child_id, assessment_id):
    """Runs the real task twice in one process, as a Celery worker does."""
    second = client.post("/assessments", json={"child_id": child_id}, headers=auth_headers)
    second_id = second.json()["id"]
    assert client.post(f"/assessments/{second_id}/complete", headers=auth_headers).is_success

    args = []
    for aid in (assessment_id, second_id):
        status = client.get(f"/assessments/{aid}/task-status", headers=auth_headers).json()
        args += [aid, status["task_id"]]

    script = (
        "import sys\n"
        "from app.tasks.assessment_tasks import score_and_recommend as task\n"
        "a = sys.argv[1:]\n"
        "for aid, tid in zip(a[::2], a[1::2]):\n"
        "    task.apply(args=[aid, tid, 'Communication'], throw=True)\n"
    )
    result = subprocess.run(
        [sys.executable, "-c", script, *args], capture_output=True, text=True, timeout=60
    )
    assert result.returncode == 0, result.stderr[-2000:]

    for aid in (assessment_id, second_id):
        status = client.get(f"/assessments/{aid}/task-status", headers=auth_headers).json()
        assert status["status"] == "success"


@skip
def test_complete_already_completed_returns_400(client, auth_headers, assessment_id):
    resp = client.post(
        f"/assessments/{assessment_id}/complete",
        headers=auth_headers,
    )
    assert resp.status_code == 400


# ── Interactions ──────────────────────────────────────────────────────────────


@skip
def test_set_interaction(client, auth_headers, child_id):
    resource_id = "TOOL-001"
    resp = client.put(
        f"/children/{child_id}/resources/{resource_id}/interaction",
        json={"state": "saved"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["state"] == "saved"


@skip
def test_list_interactions(client, auth_headers, child_id):
    resp = client.get(f"/children/{child_id}/resource-interactions", headers=auth_headers)
    assert resp.status_code == 200
    interactions = resp.json()["interactions"]
    assert isinstance(interactions, list)
    assert any(i["resource_id"] == "TOOL-001" for i in interactions)


@skip
def test_dismiss_interaction(client, auth_headers, child_id):
    resource_id = "TOOL-002"
    resp = client.put(
        f"/children/{child_id}/resources/{resource_id}/interaction",
        json={"state": "dismissed"},
        headers=auth_headers,
    )
    assert resp.status_code == 200
    assert resp.json()["state"] == "dismissed"


# ── Journal ───────────────────────────────────────────────────────────────────


@skip
def test_create_journal_entry(client, auth_headers, child_id):
    resp = client.post(
        f"/children/{child_id}/journal",
        json={
            "domain_tag": "Communication",
            "intensity": 4,
            "free_text": "Had a hard time asking for snack",
        },
        headers=auth_headers,
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["domain_tag"] == "Communication"
    assert body["intensity"] == 4


@skip
def test_list_journal_entries(client, auth_headers, child_id):
    resp = client.get(f"/children/{child_id}/journal", headers=auth_headers)
    assert resp.status_code == 200
    entries = resp.json()["entries"]
    assert isinstance(entries, list)
    assert len(entries) >= 1


@skip
def test_get_patterns(client, auth_headers, child_id):
    resp = client.get(f"/children/{child_id}/patterns", headers=auth_headers)
    assert resp.status_code == 200
    assert isinstance(resp.json()["patterns"], list)


# ── Progress + Dashboard ──────────────────────────────────────────────────────


@skip
def test_get_progress(client, auth_headers, child_id):
    resp = client.get(f"/children/{child_id}/progress", headers=auth_headers)
    assert resp.status_code == 200
    assert isinstance(resp.json(), list)


@skip
def test_get_dashboard(client, auth_headers, child_id):
    resp = client.get(f"/children/{child_id}/dashboard", headers=auth_headers)
    assert resp.status_code == 200
    body = resp.json()
    assert "trajectory" in body
    assert "domain_trends" in body
    assert "outcome_rates" in body
    assert "reassessment_prompts" in body
    assert "active_patterns" in body


# ── Account deletion ──────────────────────────────────────────────────────────


@skip
def test_delete_account_removes_all_family_data(client):
    from sqlalchemy import text

    from app.database import AsyncSessionLocal

    user_id, token = asyncio.run(_create_user_and_token())
    headers = {"Authorization": f"Bearer {token}"}
    child = client.post("/children", json={"name": "Sam"}, headers=headers).json()["id"]
    entry = {"domain_tag": "Communication", "intensity": 2, "free_text": "Asked for juice"}
    client.post(f"/children/{child}/journal", json=entry, headers=headers)
    aid = client.post("/assessments", json={"child_id": child}, headers=headers).json()["id"]
    client.post(f"/assessments/{aid}/complete", headers=headers)

    async def count_rows() -> list[int]:
        queries = {
            "SELECT count(*) FROM users WHERE id = :id": user_id,
            "SELECT count(*) FROM children WHERE id = :id": child,
            "SELECT count(*) FROM journal_entries WHERE child_id = :id": child,
            "SELECT count(*) FROM assessments WHERE id = :id": aid,
            "SELECT count(*) FROM background_tasks WHERE payload->>'main_concern' IS NULL"
            " AND (assessment_id = :id OR assessment_id IS NULL)": aid,
        }
        async with AsyncSessionLocal() as db:
            return [(await db.execute(text(q), {"id": v})).scalar_one() for q, v in queries.items()]

    before = client.portal.call(count_rows)
    assert min(before) >= 1

    assert client.delete("/auth/account", headers=headers).status_code == 204
    after = client.portal.call(count_rows)
    assert after == [0, 0, 0, 0, before[4] - 1]
