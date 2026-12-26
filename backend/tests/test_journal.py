"""Tests for journal pattern detection and recommendation journal boosts."""

import pytest

from app.logic.recommendations import (
    JOURNAL_BOOST,
    RESOURCE_LIBRARY,
    compute_journal_boosts,
    get_recommendations,
)
from app.models.journal import DOMAIN_TAGS
from app.repositories.journal_repository import (
    PATTERN_MIN_ENTRIES,
    PATTERN_MIN_INTENSITY,
    PATTERN_WINDOW_DAYS,
)

ALL_LOW = {
    "Communication": 50,
    "Social Interaction": 50,
    "Repetitive Behaviors": 50,
    "Sensory Processing": 50,
    "Emotional Regulation": 50,
    "Daily Function": 50,
}


# ── Domain tag constants ──────────────────────────────────────────────────────

SCORING_DOMAINS = {
    "Communication",
    "Social Interaction",
    "Repetitive Behaviors",
    "Sensory Processing",
    "Emotional Regulation",
    "Daily Function",
}


class TestDomainTags:
    def test_domain_tags_include_all_scoring_domains(self):
        assert SCORING_DOMAINS.issubset(set(DOMAIN_TAGS))

    def test_other_tag_present_as_fallback(self):
        # "Other" is a generic catch-all for the journal UI; not a scoring domain
        assert "Other" in DOMAIN_TAGS


# ── Pattern detection thresholds ──────────────────────────────────────────────


class TestPatternThresholds:
    def test_window_is_14_days(self):
        assert PATTERN_WINDOW_DAYS == 14

    def test_min_entries_is_3(self):
        assert PATTERN_MIN_ENTRIES == 3

    def test_min_intensity_is_3(self):
        assert PATTERN_MIN_INTENSITY == 3


# ── compute_journal_boosts ────────────────────────────────────────────────────


class TestComputeJournalBoosts:
    def test_empty_patterns_returns_empty(self):
        assert compute_journal_boosts(set()) == {}

    def test_unknown_domain_returns_empty(self):
        boosts = compute_journal_boosts({"NotARealDomain"})
        assert boosts == {}

    def test_communication_pattern_boosts_communication_resources(self):
        boosts = compute_journal_boosts({"Communication"})
        # At least some resources should be boosted
        assert len(boosts) > 0
        # All boosted resources should have Communication in their domain unlocks
        resource_map = {r["id"]: r for r in RESOURCE_LIBRARY}
        for rid, boost in boosts.items():
            resource = resource_map[rid]
            assert "Communication" in resource["domainUnlocks"], (
                f"{rid} boosted but doesn't have Communication unlock"
            )

    def test_boost_amount_equals_journal_boost_constant(self):
        boosts = compute_journal_boosts({"Communication"})
        for boost in boosts.values():
            assert boost == JOURNAL_BOOST

    def test_multiple_pattern_domains_stack(self):
        single_boosts = compute_journal_boosts({"Communication"})
        double_boosts = compute_journal_boosts({"Communication", "Sensory Processing"})

        # Double should have at least as many boosted resources
        assert len(double_boosts) >= len(single_boosts)

        # Resources boosted by both should have double the boost
        resource_map = {r["id"]: r for r in RESOURCE_LIBRARY}
        for rid, boost in double_boosts.items():
            resource = resource_map[rid]
            has_com = "Communication" in {
                k
                for k in resource["domainUnlocks"]
                if k not in {"_anyDomain", "_any2Domains", "_any3Domains"}
            }
            has_sen = "Sensory Processing" in {
                k
                for k in resource["domainUnlocks"]
                if k not in {"_anyDomain", "_any2Domains", "_any3Domains"}
            }
            if has_com and has_sen:
                assert boost == 2 * JOURNAL_BOOST

    def test_all_scoring_domains_produce_boosts(self):
        for domain in SCORING_DOMAINS:
            boosts = compute_journal_boosts({domain})
            assert len(boosts) > 0, f"No boosts produced for domain: {domain}"

    def test_other_domain_produces_no_boosts(self):
        # "Other" is a catch-all tag with no resource mapping
        boosts = compute_journal_boosts({"Other"})
        assert len(boosts) == 0


# ── Journal boosts applied in get_recommendations ────────────────────────────


class TestJournalBoostsInRanking:
    def test_journal_boosts_raise_scores(self):
        base = get_recommendations(ALL_LOW, {}, "Communication")
        boosted = get_recommendations(
            ALL_LOW,
            {},
            "Communication",
            journal_boosts={"ASMT_001": JOURNAL_BOOST * 100}
            if any(r["id"] == "ASMT_001" for r in base["Assessments"])
            else compute_journal_boosts({"Communication"}),
        )
        # At least one score should differ
        base_ids = [r["id"] for r in base["Assessments"]]
        boosted_ids = [r["id"] for r in boosted["Assessments"]]
        # Order or composition may change with boosts applied
        assert base_ids != boosted_ids or len(base_ids) == 0

    def test_journal_boost_exact_score_addition(self):
        base = get_recommendations(ALL_LOW, {}, None)
        all_base = [r for s in base.values() for r in s]
        if not all_base:
            pytest.skip("No resources to test")

        target_id = all_base[0]["id"]
        base_score = all_base[0]["ranking_components"]["total_score"]

        boosted = get_recommendations(ALL_LOW, {}, None, journal_boosts={target_id: JOURNAL_BOOST})
        all_boosted = [r for s in boosted.values() for r in s]
        boosted_resource = next((r for r in all_boosted if r["id"] == target_id), None)

        assert boosted_resource is not None
        assert boosted_resource["ranking_components"]["total_score"] == base_score + JOURNAL_BOOST

    def test_journal_and_feedback_boosts_stack(self):
        target_id = next(
            r["id"] for r in RESOURCE_LIBRARY if "Communication" in r.get("domainUnlocks", {})
        )
        journal_b = {target_id: JOURNAL_BOOST}
        feedback_b = {target_id: 100}

        base = get_recommendations(ALL_LOW, {}, None)
        all_base = [r for s in base.values() for r in s]
        base_resource = next((r for r in all_base if r["id"] == target_id), None)

        stacked = get_recommendations(
            ALL_LOW, {}, None, feedback_boosts=feedback_b, journal_boosts=journal_b
        )
        all_stacked = [r for s in stacked.values() for r in s]
        stacked_resource = next((r for r in all_stacked if r["id"] == target_id), None)

        if base_resource and stacked_resource:
            expected = base_resource["ranking_components"]["total_score"] + JOURNAL_BOOST + 100
            assert stacked_resource["ranking_components"]["total_score"] == expected

    def test_empty_journal_boosts_changes_nothing(self):
        base = get_recommendations(ALL_LOW, {}, "Communication")
        no_boost = get_recommendations(ALL_LOW, {}, "Communication", journal_boosts={})
        assert [r["id"] for s in base.values() for r in s] == [
            r["id"] for s in no_boost.values() for r in s
        ]

    def test_dismissed_overrides_journal_boost(self):
        base = get_recommendations(ALL_LOW, {}, None)
        all_ids = {r["id"] for s in base.values() for r in s}
        if not all_ids:
            pytest.skip("No resources")

        target = next(iter(all_ids))
        result = get_recommendations(
            ALL_LOW,
            {},
            None,
            dismissed_ids={target},
            journal_boosts={target: JOURNAL_BOOST * 100},
        )
        result_ids = {r["id"] for s in result.values() for r in s}
        assert target not in result_ids
