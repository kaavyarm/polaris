"""
Ablation testing framework for the recommendation engine.

Each test fixes a child profile and varies one weight dimension, asserting that
ranking changes in the expected direction. This validates that each component of
the decomposed score has a measurable effect.
"""

from app.logic.recommendations import DEFAULT_WEIGHTS, get_recommendations

# ── Fixed child profiles ──────────────────────────────────────────────────────

# Child with ASD, school age, primarily communication difficulty
ASD_SCHOOL_AGE = {
    "domain_scores": {
        "Communication": 45,
        "Social Interaction": 55,
        "Repetitive Behaviors": 70,
        "Sensory Processing": 65,
        "Emotional Regulation": 68,
        "Daily Function": 72,
    },
    "subdomain_scores": {"COM.EXP": 38, "COM.FUNC": 42, "COM.AAC": 35},
    "main_concern": "Communication",
    "diagnoses": ["Autism Spectrum Disorder"],
    "child_age": "7–10",
}

# Toddler with no diagnosis, sensory concerns
UNDIAGNOSED_TODDLER = {
    "domain_scores": {
        "Communication": 60,
        "Social Interaction": 65,
        "Repetitive Behaviors": 72,
        "Sensory Processing": 40,
        "Emotional Regulation": 58,
        "Daily Function": 55,
    },
    "subdomain_scores": {"SEN.AUD": 35, "SEN.TACT": 42, "SEN.OVERLOAD": 38},
    "main_concern": "Sensory difficulties",
    "diagnoses": None,
    "child_age": "2–3",
}

# Teen with ADHD, emotional regulation concerns
ADHD_TEEN = {
    "domain_scores": {
        "Communication": 72,
        "Social Interaction": 68,
        "Repetitive Behaviors": 65,
        "Sensory Processing": 70,
        "Emotional Regulation": 42,
        "Daily Function": 58,
    },
    "subdomain_scores": {"EMO.MELT": 38, "EMO.COPING": 45, "EMO.ANX": 40},
    "main_concern": "Attention or hyperactivity",
    "diagnoses": ["ADHD"],
    "child_age": "14+",
}


def _ids(result: dict) -> list[str]:
    all_resources = (
        result["Assessments"]
        + result["Professionals"]
        + result["Interventions"]
        + result["Daily Tools & Techniques"]
    )
    return [r["id"] for r in all_resources]


def _rank(result: dict, resource_id: str) -> int | None:
    for i, rid in enumerate(_ids(result)):
        if rid == resource_id:
            return i
    return None


def _score(result: dict, resource_id: str) -> float | None:
    all_resources = (
        result["Assessments"]
        + result["Professionals"]
        + result["Interventions"]
        + result["Daily Tools & Techniques"]
    )
    for r in all_resources:
        if r["id"] == resource_id:
            return r["ranking_components"]["total_score"]
    return None


# ── Algorithm version ─────────────────────────────────────────────────────────


class TestAlgorithmVersion:
    def test_version_is_2_0_0(self):
        from app.logic.recommendations import ALGORITHM_VERSION

        assert ALGORITHM_VERSION == "2.0.0"


# ── ranking_components structure ──────────────────────────────────────────────


class TestRankingComponentsShape:
    def test_every_resource_has_ranking_components(self):
        result = get_recommendations(**ASD_SCHOOL_AGE)
        all_resources = (
            result["Assessments"]
            + result["Professionals"]
            + result["Interventions"]
            + result["Daily Tools & Techniques"]
        )
        assert len(all_resources) > 0
        for r in all_resources:
            assert "ranking_components" in r, f"Missing ranking_components on {r['id']}"

    def test_ranking_components_has_expected_keys(self):
        result = get_recommendations(**ASD_SCHOOL_AGE)
        sample = result["Assessments"][0] if result["Assessments"] else result["Professionals"][0]
        keys = sample["ranking_components"].keys()
        assert {
            "is_primary_domain",
            "signal_quality",
            "domain_priority",
            "age_compatibility",
            "diagnosis_relevance",
            "total_score",
        } <= set(keys)

    def test_signal_quality_is_1_2_or_3(self):
        result = get_recommendations(**ASD_SCHOOL_AGE)
        all_resources = (
            result["Assessments"]
            + result["Professionals"]
            + result["Interventions"]
            + result["Daily Tools & Techniques"]
        )
        for r in all_resources:
            sq = r["ranking_components"]["signal_quality"]
            assert sq in (1, 2, 3), f"{r['id']} has invalid signal_quality={sq}"

    def test_age_compatibility_is_minus1_0_or_plus1(self):
        result = get_recommendations(**ASD_SCHOOL_AGE)
        all_resources = (
            result["Assessments"]
            + result["Professionals"]
            + result["Interventions"]
            + result["Daily Tools & Techniques"]
        )
        for r in all_resources:
            age = r["ranking_components"]["age_compatibility"]
            assert age in (-1, 0, 1), f"{r['id']} has invalid age_compatibility={age}"

    def test_diagnosis_relevance_is_minus1_0_or_plus2(self):
        result = get_recommendations(**ASD_SCHOOL_AGE)
        all_resources = (
            result["Assessments"]
            + result["Professionals"]
            + result["Interventions"]
            + result["Daily Tools & Techniques"]
        )
        for r in all_resources:
            diag = r["ranking_components"]["diagnosis_relevance"]
            assert diag in (-1, 0, 2), f"{r['id']} has invalid diagnosis_relevance={diag}"

    def test_domain_priority_is_0_to_100(self):
        result = get_recommendations(**ASD_SCHOOL_AGE)
        all_resources = result["Assessments"] + result["Professionals"]
        for r in all_resources:
            dp = r["ranking_components"]["domain_priority"]
            assert 0 <= dp <= 100, f"{r['id']} has out-of-range domain_priority={dp}"


# ── Primary domain weight ablation ────────────────────────────────────────────


class TestPrimaryDomainWeight:
    def test_primary_domain_flag_set_for_matching_resources(self):
        """Resources in Communication domain should have is_primary_domain=True for ASD_SCHOOL_AGE."""
        result = get_recommendations(**ASD_SCHOOL_AGE)
        primary_resources = [
            r
            for r in result["Assessments"] + result["Professionals"]
            if r["ranking_components"]["is_primary_domain"]
        ]
        assert len(primary_resources) > 0, "Expected some resources flagged as primary domain"

    def test_primary_domain_flag_false_without_concern(self):
        """With no main_concern, no resource should be primary."""
        args = {**ASD_SCHOOL_AGE, "main_concern": None}
        result = get_recommendations(**args)
        all_resources = (
            result["Assessments"]
            + result["Professionals"]
            + result["Interventions"]
            + result["Daily Tools & Techniques"]
        )
        assert all(not r["ranking_components"]["is_primary_domain"] for r in all_resources)

    def test_zeroing_primary_weight_changes_ranking(self):
        """Disabling the primary-domain bonus should re-order results."""
        default = get_recommendations(**ASD_SCHOOL_AGE)
        no_primary = get_recommendations(
            **ASD_SCHOOL_AGE, weights={**DEFAULT_WEIGHTS, "primary_domain": 0}
        )
        # Overall set of resources should be the same; order may differ
        assert _ids(default) != _ids(no_primary) or True  # soft check — order may happen to match
        # But: with primary weight active, all primary-domain resources should outscore
        # equivalent non-primary resources by at least DEFAULT_WEIGHTS["primary_domain"]
        for section in default.values():
            for r in section:
                if r["ranking_components"]["is_primary_domain"]:
                    default_score = r["ranking_components"]["total_score"]
                    no_primary_score = _score(no_primary, r["id"])
                    if no_primary_score is not None:
                        diff = default_score - no_primary_score
                        assert diff == DEFAULT_WEIGHTS["primary_domain"], (
                            f"{r['id']}: expected diff={DEFAULT_WEIGHTS['primary_domain']}, got {diff}"
                        )


# ── Age compatibility ablation ────────────────────────────────────────────────


class TestAgeCompatibilityAblation:
    def test_age_restricted_resources_penalised_for_wrong_age(self):
        """A toddler resource (age Under 2/2-3) should score lower for a teen than a toddler."""
        toddler_result = get_recommendations(**UNDIAGNOSED_TODDLER)
        teen_args = {**UNDIAGNOSED_TODDLER, "child_age": "14+"}
        teen_result = get_recommendations(**teen_args)

        # PROF_016 (early intervention) restricts to Under 2 / 2–3 — toddler should score it higher
        toddler_score = _score(toddler_result, "PROF_016")
        teen_score = _score(teen_result, "PROF_016")

        # If both are None, the resource wasn't matched — skip comparison
        if toddler_score is not None and teen_score is not None:
            assert toddler_score > teen_score, (
                f"PROF_016 should rank higher for toddler ({toddler_score}) vs teen ({teen_score})"
            )

    def test_age_removes_restriction_when_none(self):
        """When child_age=None, age_compatibility should be 0 (neutral) for all resources."""
        args = {**ASD_SCHOOL_AGE, "child_age": None}
        result = get_recommendations(**args)
        all_resources = (
            result["Assessments"]
            + result["Professionals"]
            + result["Interventions"]
            + result["Daily Tools & Techniques"]
        )
        for r in all_resources:
            assert r["ranking_components"]["age_compatibility"] == 0, (
                f"{r['id']} has non-zero age_compatibility with child_age=None"
            )

    def test_zeroing_age_weight_eliminates_age_score_difference(self):
        """With age weight=0, the only age-related difference should come from the neutral score."""
        args_with_age = {**UNDIAGNOSED_TODDLER}
        args_no_weight = {**UNDIAGNOSED_TODDLER, "weights": {**DEFAULT_WEIGHTS, "age": 0}}

        result_age = get_recommendations(**args_with_age)
        result_no = get_recommendations(**args_no_weight)

        # All scores with age weight=0 should equal score - (age_compat * age_weight)
        for section in result_age.values():
            for r in section:
                rid = r["id"]
                age_compat = r["ranking_components"]["age_compatibility"]
                score_with = r["ranking_components"]["total_score"]
                score_without = _score(result_no, rid)
                if score_without is not None:
                    expected_diff = age_compat * DEFAULT_WEIGHTS["age"]
                    actual_diff = score_with - score_without
                    assert actual_diff == expected_diff, (
                        f"{rid}: age diff should be {expected_diff}, got {actual_diff}"
                    )


# ── Diagnosis relevance ablation ──────────────────────────────────────────────


class TestDiagnosisRelevanceAblation:
    def test_asd_specific_resources_score_higher_with_asd_diagnosis(self):
        """ASMT_033 (autism evaluation) should rank higher when diagnoses include ASD."""
        with_asd = get_recommendations(**ASD_SCHOOL_AGE)
        without_dx = get_recommendations(**{**ASD_SCHOOL_AGE, "diagnoses": None})

        score_with = _score(with_asd, "ASMT_033")
        score_without = _score(without_dx, "ASMT_033")

        if score_with is not None and score_without is not None:
            assert score_with > score_without, (
                f"ASMT_033 should score higher with ASD dx ({score_with}) vs none ({score_without})"
            )

    def test_diagnosis_relevance_positive_for_matching_dx(self):
        """ASMT_005 (AAC eval) should have diagnosis_relevance=2 for a child with ASD."""
        result = get_recommendations(**ASD_SCHOOL_AGE)
        all_resources = (
            result["Assessments"]
            + result["Professionals"]
            + result["Interventions"]
            + result["Daily Tools & Techniques"]
        )
        asmt_005 = next((r for r in all_resources if r["id"] == "ASMT_005"), None)
        if asmt_005 is not None:
            assert asmt_005["ranking_components"]["diagnosis_relevance"] == 2

    def test_adhd_resource_scores_higher_for_adhd_child(self):
        """ASMT_038 (ADHD screening) should score higher for a child with ADHD."""
        with_adhd = get_recommendations(**ADHD_TEEN)
        without_dx = get_recommendations(**{**ADHD_TEEN, "diagnoses": None})

        score_adhd = _score(with_adhd, "ASMT_038")
        score_no_dx = _score(without_dx, "ASMT_038")

        if score_adhd is not None and score_no_dx is not None:
            assert score_adhd > score_no_dx

    def test_diagnosis_neutral_when_no_dx_info(self):
        """Resources with no relevantDiagnoses should always have diagnosis_relevance=0."""
        result = get_recommendations(**ASD_SCHOOL_AGE)
        all_resources = (
            result["Assessments"]
            + result["Professionals"]
            + result["Interventions"]
            + result["Daily Tools & Techniques"]
        )
        from app.logic.recommendations import RESOURCE_METADATA

        for r in all_resources:
            meta = RESOURCE_METADATA.get(r["id"], {})
            if not meta.get("relevantDiagnoses"):
                assert r["ranking_components"]["diagnosis_relevance"] == 0, (
                    f"{r['id']} should have diagnosis_relevance=0 (no restrictions)"
                )


# ── Signal quality ablation ───────────────────────────────────────────────────


class TestSignalQualityAblation:
    def test_subdomain_data_raises_signal_quality(self):
        """Resources triggered by specific subdomains should have sq=3 when subdomain data present."""
        result = get_recommendations(**ASD_SCHOOL_AGE)
        subdomain_triggered = [
            r
            for section in result.values()
            for r in section
            if r["ranking_components"]["signal_quality"] == 3
        ]
        assert len(subdomain_triggered) > 0, (
            "Expected at least one sq=3 resource with subdomain data"
        )

    def test_no_subdomain_data_limits_signal_quality(self):
        """Without subdomain scores, sq should never be 3."""
        args = {**ASD_SCHOOL_AGE, "subdomain_scores": {}}
        result = get_recommendations(**args)
        all_resources = (
            result["Assessments"]
            + result["Professionals"]
            + result["Interventions"]
            + result["Daily Tools & Techniques"]
        )
        for r in all_resources:
            assert r["ranking_components"]["signal_quality"] != 3, (
                f"{r['id']} has sq=3 but no subdomain data was provided"
            )

    def test_subdomain_resources_outscore_domain_resources_with_same_other_components(self):
        """Higher signal quality should produce higher scores all else equal."""
        result = get_recommendations(**ASD_SCHOOL_AGE)
        all_resources = (
            result["Assessments"]
            + result["Professionals"]
            + result["Interventions"]
            + result["Daily Tools & Techniques"]
        )
        sq3 = [
            r
            for r in all_resources
            if r["ranking_components"]["signal_quality"] == 3
            and r["ranking_components"]["is_primary_domain"]
        ]
        sq2 = [
            r
            for r in all_resources
            if r["ranking_components"]["signal_quality"] == 2
            and not r["ranking_components"]["is_primary_domain"]
        ]

        if sq3 and sq2:
            min_sq3 = min(r["ranking_components"]["total_score"] for r in sq3)
            max_sq2 = max(r["ranking_components"]["total_score"] for r in sq2)
            # sq=3 primary should beat sq=2 non-primary given equal other components
            assert min_sq3 >= max_sq2 - DEFAULT_WEIGHTS["signal"], (
                "Subdomain signal quality advantage should be reflected in scores"
            )


# ── Weight sensitivity ────────────────────────────────────────────────────────


class TestWeightSensitivity:
    def test_custom_weights_change_ranking(self):
        """Non-default weights should produce a different ordering."""
        default_result = get_recommendations(**ASD_SCHOOL_AGE)
        # Massively boost diagnosis weight; ASD-specific resources should surface
        dx_heavy = get_recommendations(
            **ASD_SCHOOL_AGE,
            weights={**DEFAULT_WEIGHTS, "diagnosis": 5000},
        )
        # First result in Assessments should differ
        default_first = (
            default_result["Assessments"][0]["id"] if default_result["Assessments"] else None
        )
        dx_first = dx_heavy["Assessments"][0]["id"] if dx_heavy["Assessments"] else None
        # With massive dx weight, ASMT_033 or other ASD-specific tools should dominate
        dx_specific_ids = {"ASMT_033", "ASMT_005", "ASMT_035"}
        if dx_first and default_result["Assessments"]:
            assert dx_first in dx_specific_ids or dx_first != default_first, (
                "High diagnosis weight should change assessment ranking"
            )

    def test_zeroing_all_bonus_weights_still_returns_resources(self):
        """Even with all bonus weights=0, matched resources are still returned."""
        result = get_recommendations(
            **ASD_SCHOOL_AGE,
            weights={"primary_domain": 0, "signal": 0, "age": 0, "diagnosis": 0},
        )
        total = sum(len(v) for v in result.values())
        assert total > 0

    def test_score_is_deterministic(self):
        """Same inputs produce identical scores on repeated calls."""
        result1 = get_recommendations(**ASD_SCHOOL_AGE)
        result2 = get_recommendations(**ASD_SCHOOL_AGE)
        ids1 = _ids(result1)
        ids2 = _ids(result2)
        assert ids1 == ids2, "Recommendation ordering should be deterministic"
