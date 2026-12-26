"""Tests for progress snapshot creation and dashboard aggregation."""

from datetime import UTC, datetime, timedelta
from unittest.mock import MagicMock

from app.models.interaction import InteractionState
from app.services.dashboard_service import (
    FULL_REASSESSMENT_DAYS,
    TREND_THRESHOLD,
    _compute_domain_trends,
    _compute_outcome_rates,
    _compute_reassessment_prompts,
    _days_since,
)

# ── Helpers ───────────────────────────────────────────────────────────────────


def make_snapshot(domain_scores, subdomain_scores=None, days_ago=0):
    s = MagicMock()
    s.domain_scores = domain_scores
    s.subdomain_scores = subdomain_scores or {}
    s.snapshot_date = datetime.now(UTC) - timedelta(days=days_ago)
    return s


def make_assessment(days_ago=None, completed=True):
    a = MagicMock()
    if days_ago is not None and completed:
        a.completed_at = datetime.now(UTC) - timedelta(days=days_ago)
    else:
        a.completed_at = None
    return a


def make_interaction(resource_id, state):
    i = MagicMock()
    i.resource_id = resource_id
    i.state = state
    return i


def make_pattern(domain_tag, entry_count=4, avg_intensity=3.5):
    p = MagicMock()
    p.domain_tag = domain_tag
    p.entry_count = entry_count
    p.avg_intensity = avg_intensity
    return p


DOMAIN_SCORES_A = {
    "Communication": 60,
    "Social Interaction": 40,
    "Sensory Processing": 70,
}

DOMAIN_SCORES_B = {
    "Communication": 72,  # +12 → improving
    "Social Interaction": 35,  # -5 → stable (below threshold)
    "Sensory Processing": 50,  # -20 → declining
}


# ── _compute_domain_trends ────────────────────────────────────────────────────


def test_trends_empty_snapshots():
    assert _compute_domain_trends([]) == {}


def test_trends_single_snapshot_all_new():
    s = make_snapshot(DOMAIN_SCORES_A)
    trends = _compute_domain_trends([s])
    for domain, t in trends.items():
        assert t["direction"] == "new"
        assert t["previous"] is None
        assert t["current"] == DOMAIN_SCORES_A[domain]


def test_trends_two_snapshots_improving():
    s1 = make_snapshot(DOMAIN_SCORES_A, days_ago=10)
    s2 = make_snapshot(DOMAIN_SCORES_B, days_ago=0)
    trends = _compute_domain_trends([s1, s2])
    assert trends["Communication"]["direction"] == "improving"


def test_trends_two_snapshots_declining():
    s1 = make_snapshot(DOMAIN_SCORES_A, days_ago=10)
    s2 = make_snapshot(DOMAIN_SCORES_B, days_ago=0)
    trends = _compute_domain_trends([s1, s2])
    assert trends["Sensory Processing"]["direction"] == "declining"


def test_trends_two_snapshots_stable_within_threshold():
    s1 = make_snapshot(DOMAIN_SCORES_A, days_ago=10)
    s2 = make_snapshot(DOMAIN_SCORES_B, days_ago=0)
    trends = _compute_domain_trends([s1, s2])
    # Social Interaction: 40 → 35 = -5, below TREND_THRESHOLD=5
    assert trends["Social Interaction"]["direction"] == "stable"


def test_trends_exactly_at_threshold_is_stable():
    s1 = make_snapshot({"Communication": 50}, days_ago=10)
    s2 = make_snapshot({"Communication": 50 + TREND_THRESHOLD}, days_ago=0)
    trends = _compute_domain_trends([s1, s2])
    # strictly greater than threshold → improving; equal is stable
    assert trends["Communication"]["direction"] == "stable"


def test_trends_just_above_threshold_improving():
    s1 = make_snapshot({"Communication": 50}, days_ago=10)
    s2 = make_snapshot({"Communication": 50 + TREND_THRESHOLD + 1}, days_ago=0)
    trends = _compute_domain_trends([s1, s2])
    assert trends["Communication"]["direction"] == "improving"


def test_trends_previous_values_correct():
    s1 = make_snapshot(DOMAIN_SCORES_A, days_ago=10)
    s2 = make_snapshot(DOMAIN_SCORES_B, days_ago=0)
    trends = _compute_domain_trends([s1, s2])
    assert trends["Communication"]["previous"] == 60
    assert trends["Communication"]["current"] == 72


# ── _compute_outcome_rates ────────────────────────────────────────────────────


def test_outcome_rates_empty_interactions():
    assert _compute_outcome_rates([]) == {}


def test_outcome_rates_ignores_saved_and_viewed():
    # saved / viewed should not count toward outcome rates
    i1 = make_interaction("ASMT-001", InteractionState.saved)
    i2 = make_interaction("ASMT-001", InteractionState.viewed)
    assert _compute_outcome_rates([i1, i2]) == {}


def test_outcome_rates_helpful_increments():
    # Use a known resource from the library that has specific domain unlocks
    # ASMT-002 unlocks Communication (COM) domain
    from app.logic.recommendations import RESOURCE_LIBRARY

    resource = next((r for r in RESOURCE_LIBRARY if r["domainUnlocks"]), None)
    assert resource is not None, "Need at least one resource with domain unlocks"
    rid = resource["id"]

    i = make_interaction(rid, InteractionState.helpful)
    rates = _compute_outcome_rates([i])
    # At least one domain should have helpful=1
    assert any(v["helpful"] == 1 for v in rates.values())


def test_outcome_rates_tried_increments():
    from app.logic.recommendations import RESOURCE_LIBRARY

    resource = next((r for r in RESOURCE_LIBRARY if r["domainUnlocks"]), None)
    rid = resource["id"]
    i = make_interaction(rid, InteractionState.tried)
    rates = _compute_outcome_rates([i])
    assert any(v["tried"] == 1 for v in rates.values())


def test_outcome_rates_computes_rate():
    from app.logic.recommendations import RESOURCE_LIBRARY

    resource = next((r for r in RESOURCE_LIBRARY if r["domainUnlocks"]), None)
    rid = resource["id"]
    i1 = make_interaction(rid, InteractionState.helpful)
    i2 = make_interaction(rid, InteractionState.tried)
    rates = _compute_outcome_rates([i1, i2])
    # 1 helpful / 2 total = 0.5
    for rate in rates.values():
        if rate["tried"] + rate["helpful"] == 2:
            assert rate["rate"] == 0.5


def test_outcome_rates_unknown_resource_is_skipped():
    i = make_interaction("NONEXISTENT-999", InteractionState.helpful)
    assert _compute_outcome_rates([i]) == {}


# ── _compute_reassessment_prompts ─────────────────────────────────────────────


def test_no_prompts_when_no_assessment_and_no_patterns():
    prompts = _compute_reassessment_prompts(None, [], [])
    assert prompts == []


def test_full_reassessment_prompt_when_overdue():
    assessment = make_assessment(days_ago=FULL_REASSESSMENT_DAYS + 5)
    prompts = _compute_reassessment_prompts(assessment, [], [])
    assert len(prompts) == 1
    assert prompts[0]["type"] == "full"
    assert prompts[0]["days_since"] == FULL_REASSESSMENT_DAYS + 5


def test_no_full_prompt_when_recent_assessment():
    assessment = make_assessment(days_ago=10)
    prompts = _compute_reassessment_prompts(assessment, [], [])
    assert prompts == []


def test_no_full_prompt_when_assessment_not_completed():
    assessment = make_assessment(completed=False)
    prompts = _compute_reassessment_prompts(assessment, [], [])
    assert prompts == []


def test_domain_prompt_when_pattern_without_subdomain_data():
    pattern = make_pattern("Communication")
    snapshot = make_snapshot({"Communication": 50}, subdomain_scores={})
    prompts = _compute_reassessment_prompts(None, [snapshot], [pattern])
    domain_prompts = [p for p in prompts if p["type"] == "domain"]
    assert len(domain_prompts) == 1
    assert domain_prompts[0]["domain"] == "Communication"


def test_no_domain_prompt_when_pattern_has_subdomain_data():
    pattern = make_pattern("Communication")
    # COM.exp is a subdomain under Communication (prefix COM)
    snapshot = make_snapshot({"Communication": 50}, subdomain_scores={"COM.exp": 40})
    prompts = _compute_reassessment_prompts(None, [snapshot], [pattern])
    domain_prompts = [p for p in prompts if p["type"] == "domain"]
    assert domain_prompts == []


def test_multiple_patterns_generate_multiple_domain_prompts():
    patterns = [make_pattern("Communication"), make_pattern("Sensory Processing")]
    snapshot = make_snapshot({}, subdomain_scores={})
    prompts = _compute_reassessment_prompts(None, [snapshot], patterns)
    domain_prompts = [p for p in prompts if p["type"] == "domain"]
    assert len(domain_prompts) == 2


# ── _days_since ───────────────────────────────────────────────────────────────


def test_days_since_returns_none_for_no_assessment():
    assert _days_since(None) is None


def test_days_since_returns_none_for_incomplete_assessment():
    assert _days_since(make_assessment(completed=False)) is None


def test_days_since_returns_correct_days():
    assessment = make_assessment(days_ago=15)
    result = _days_since(assessment)
    assert result == 15
