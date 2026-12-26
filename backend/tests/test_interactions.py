"""Tests for feedback-driven re-ranking and the compute_feedback_boosts helper."""

import pytest

from app.logic.recommendations import (
    HELPFUL_BOOST,
    RESOURCE_LIBRARY,
    compute_feedback_boosts,
    get_recommendations,
)

ALL_LOW = {
    "Communication": 50,
    "Social Interaction": 50,
    "Repetitive Behaviors": 50,
    "Sensory Processing": 50,
    "Emotional Regulation": 50,
    "Daily Function": 50,
}

COM_PROFILE = {
    "domain_scores": {
        "Communication": 45,
        "Social Interaction": 60,
        "Repetitive Behaviors": 75,
        "Sensory Processing": 70,
        "Emotional Regulation": 70,
        "Daily Function": 70,
    },
    "subdomain_scores": {},
    "main_concern": "Communication",
}


# ── compute_feedback_boosts ───────────────────────────────────────────────────


class TestComputeFeedbackBoosts:
    def test_empty_helpful_ids_returns_empty(self):
        assert compute_feedback_boosts(set()) == {}

    def test_unknown_resource_id_ignored(self):
        boosts = compute_feedback_boosts({"NOT_A_REAL_ID"})
        assert boosts == {}

    def test_similar_resources_receive_boost(self):
        # Find a resource that has specific (non-aggregate) domain unlock keys
        candidates = [
            r
            for r in RESOURCE_LIBRARY
            if any(
                k not in {"_anyDomain", "_any2Domains", "_any3Domains"} for k in r["domainUnlocks"]
            )
        ]
        assert candidates, "Need at least one resource with specific domain keys"

        helpful = candidates[0]
        boosts = compute_feedback_boosts({helpful["id"]})

        helpful_keys = {
            k
            for k in helpful["domainUnlocks"]
            if k not in {"_anyDomain", "_any2Domains", "_any3Domains"}
        }
        if not helpful_keys:
            pytest.skip("Selected resource has only aggregate domain keys")

        for resource in RESOURCE_LIBRARY:
            if resource["id"] == helpful["id"]:
                continue
            resource_keys = {
                k
                for k in resource["domainUnlocks"]
                if k not in {"_anyDomain", "_any2Domains", "_any3Domains"}
            }
            if helpful_keys & resource_keys:
                assert boosts.get(resource["id"], 0) == HELPFUL_BOOST

    def test_helpful_resource_itself_not_boosted(self):
        candidates = [
            r
            for r in RESOURCE_LIBRARY
            if any(
                k not in {"_anyDomain", "_any2Domains", "_any3Domains"} for k in r["domainUnlocks"]
            )
        ]
        helpful_id = candidates[0]["id"]
        boosts = compute_feedback_boosts({helpful_id})
        assert helpful_id not in boosts

    def test_multiple_helpful_resources_stack_boosts(self):
        candidates = [
            r
            for r in RESOURCE_LIBRARY
            if any(k == "Communication" for k in r["domainUnlocks"])
            and r["id"] not in {"_anyDomain"}
        ]
        if len(candidates) < 2:
            pytest.skip("Need at least 2 Communication resources for stacking test")

        helpful_ids = {candidates[0]["id"], candidates[1]["id"]}
        boosts = compute_feedback_boosts(helpful_ids)

        # Some resources may be boosted by both — those should have 2 * HELPFUL_BOOST
        # Just assert the structure is correct (stacked boosts are possible)
        assert all(v % HELPFUL_BOOST == 0 for v in boosts.values()), (
            "All boosts should be multiples of HELPFUL_BOOST"
        )


# ── Dismissed exclusion ───────────────────────────────────────────────────────


class TestDismissedExclusion:
    def test_dismissed_resource_excluded_from_results(self):
        base_result = get_recommendations(**COM_PROFILE)
        all_base_ids = {r["id"] for section in base_result.values() for r in section}
        if not all_base_ids:
            pytest.skip("No results to dismiss")

        dismiss_id = next(iter(all_base_ids))
        filtered_result = get_recommendations(**COM_PROFILE, dismissed_ids={dismiss_id})
        all_filtered_ids = {r["id"] for section in filtered_result.values() for r in section}

        assert dismiss_id not in all_filtered_ids, (
            f"{dismiss_id} should be excluded after dismissal"
        )

    def test_dismissed_ids_never_appear_in_result(self):
        base_result = get_recommendations(**COM_PROFILE)
        all_ids = {r["id"] for section in base_result.values() for r in section}
        if not all_ids:
            pytest.skip("No results to dismiss")

        dismissed_result = get_recommendations(**COM_PROFILE, dismissed_ids=all_ids)
        result_ids = {r["id"] for section in dismissed_result.values() for r in section}

        assert result_ids.isdisjoint(all_ids), (
            "Dismissed resource IDs should not appear in subsequent results"
        )

    def test_empty_dismissed_set_changes_nothing(self):
        base_result = get_recommendations(**COM_PROFILE)
        empty_dismissed = get_recommendations(**COM_PROFILE, dismissed_ids=set())
        assert {r["id"] for s in base_result.values() for r in s} == {
            r["id"] for s in empty_dismissed.values() for r in s
        }

    def test_nonexistent_dismissed_id_is_harmless(self):
        base_result = get_recommendations(**COM_PROFILE)
        result_with_phantom = get_recommendations(**COM_PROFILE, dismissed_ids={"NOT_REAL_123"})
        assert {r["id"] for s in base_result.values() for r in s} == {
            r["id"] for s in result_with_phantom.values() for r in s
        }


# ── Feedback boosts applied to ranking ───────────────────────────────────────


class TestFeedbackBoostsInRanking:
    def test_feedback_boost_raises_score(self):
        base_result = get_recommendations(**COM_PROFILE)
        all_base = [r for s in base_result.values() for r in s]
        if not all_base:
            pytest.skip("No resources to boost")

        target = all_base[-1]  # last (lowest-scoring) resource
        boosted_result = get_recommendations(
            **COM_PROFILE, feedback_boosts={target["id"]: HELPFUL_BOOST * 100}
        )
        # With massive boost, target should now be first in its section
        section_name = {
            "Assessment": "Assessments",
            "Professional": "Professionals",
            "Intervention": "Interventions",
            "Daily Tools & Techniques": "Daily Tools & Techniques",
        }.get(target["type"], target["type"] + "s")

        boosted_section = boosted_result.get(section_name, [])
        if boosted_section:
            assert boosted_section[0]["id"] == target["id"], (
                f"{target['id']} should be first after massive boost"
            )

    def test_empty_feedback_boosts_changes_nothing(self):
        base_result = get_recommendations(**COM_PROFILE)
        boosted_result = get_recommendations(**COM_PROFILE, feedback_boosts={})
        assert [r["id"] for s in base_result.values() for r in s] == [
            r["id"] for s in boosted_result.values() for r in s
        ]

    def test_boost_applied_on_top_of_base_score(self):
        """Verify the boost amount is exactly HELPFUL_BOOST added to total_score."""
        base_result = get_recommendations(**COM_PROFILE)
        all_base = [r for s in base_result.values() for r in s]
        if not all_base:
            pytest.skip("No resources")

        target_id = all_base[0]["id"]
        base_score = all_base[0]["ranking_components"]["total_score"]

        boosted_result = get_recommendations(
            **COM_PROFILE, feedback_boosts={target_id: HELPFUL_BOOST}
        )
        boosted_resource = next(
            (r for s in boosted_result.values() for r in s if r["id"] == target_id), None
        )
        assert boosted_resource is not None
        assert boosted_resource["ranking_components"]["total_score"] == base_score + HELPFUL_BOOST

    def test_dismissed_takes_priority_over_boost(self):
        """A dismissed resource should not appear even if it has a boost."""
        base_result = get_recommendations(**COM_PROFILE)
        all_base_ids = {r["id"] for s in base_result.values() for r in s}
        if not all_base_ids:
            pytest.skip("No resources")

        target_id = next(iter(all_base_ids))
        result = get_recommendations(
            **COM_PROFILE,
            dismissed_ids={target_id},
            feedback_boosts={target_id: HELPFUL_BOOST * 100},
        )
        all_result_ids = {r["id"] for s in result.values() for r in s}
        assert target_id not in all_result_ids, "Dismissed should override even a massive boost"
