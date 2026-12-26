import asyncio
import json
import uuid

import anthropic
import httpx2
import pytest
from fastapi.testclient import TestClient

from app.config import settings
from app.services import journal_ai_service as ai

ENTRY = "The hand dryer was so loud that she covered her ears and ran out."
GOOD = {"domain_tag": "Sensory Processing", "intensity": 3, "summary": "Ran from a loud dryer."}


def _client(payload=GOOD, stop_reason="end_turn", status=200, seen=None):
    """A real SDK client whose HTTP layer returns a canned API response."""

    def handler(request):
        if seen is not None:
            seen.append(json.loads(request.content))
        if status != 200:
            error = {"type": "error", "error": {"type": "api_error", "message": "x"}}
            return httpx2.Response(status, json=error)
        content = [{"type": "text", "text": json.dumps(payload)}] if payload else []
        body = {
            "id": "msg_1",
            "type": "message",
            "role": "assistant",
            "model": "claude-opus-5-6",
            "content": content,
            "stop_reason": stop_reason,
            "stop_sequence": None,
            "usage": {"input_tokens": 10, "output_tokens": 5},
        }
        return httpx2.Response(200, json=body)

    http = anthropic.DefaultAsyncHttpxClient(transport=httpx2.MockTransport(handler))
    return anthropic.AsyncAnthropic(api_key="test", http_client=http, max_retries=0)


def test_returns_suggestion_and_sends_only_the_entry():
    seen = []
    result = asyncio.run(ai.suggest(_client(seen=seen), ENTRY))
    assert result.suggestion.model_dump() == GOOD
    assert seen[0]["messages"] == [{"role": "user", "content": f"<entry>\n{ENTRY}\n</entry>"}]


@pytest.mark.parametrize(
    "kwargs",
    [
        {"payload": None, "stop_reason": "refusal"},
        {"payload": {**GOOD, "intensity": 9}},
        {"payload": {**GOOD, "domain_tag": "Autism"}},
        {"status": 429},
        {"status": 500},
    ],
)
def test_bad_responses_become_unavailable(kwargs):
    with pytest.raises(ai.SuggestionUnavailable):
        asyncio.run(ai.suggest(_client(**kwargs), ENTRY))


@pytest.fixture
def api(monkeypatch):
    from app.dependencies import current_user_id
    from app.main import app

    monkeypatch.setattr(settings, "rate_limit_enabled", False)
    app.dependency_overrides[current_user_id] = lambda: uuid.uuid4()
    yield TestClient(app)
    app.dependency_overrides.clear()


def test_endpoint_is_off_without_a_key(api, monkeypatch):
    monkeypatch.setattr(settings, "anthropic_api_key", "")
    assert api.post("/journal/suggest", json={"text": ENTRY}).status_code == 503


def test_endpoint_returns_suggestion(api, monkeypatch):
    monkeypatch.setattr(settings, "anthropic_api_key", "test")
    monkeypatch.setattr(ai, "make_client", _client)
    resp = api.post("/journal/suggest", json={"text": ENTRY})
    assert resp.status_code == 200
    assert resp.json() == GOOD


def test_endpoint_requires_sign_in():
    from app.main import app

    assert TestClient(app).post("/journal/suggest", json={"text": ENTRY}).status_code == 401
