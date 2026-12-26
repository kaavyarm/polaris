"""Unit tests for the Python recommendation engine port."""

from app.logic.recommendations import RESOURCE_LIBRARY, get_recommendations

ALL_LOW = {
    "Communication": 50,
    "Social Interaction": 50,
    "Repetitive Behaviors": 50,
    "Sensory Processing": 50,
    "Emotional Regulation": 50,
    "Daily Function": 50,
}


class TestGetRecommendationsShape:
    def test_returns_four_sections(self):
        result = get_recommendations({}, {}, None)
        assert set(result.keys()) == {
            "Assessments",
            "Professionals",
            "Interventions",
            "Daily Tools & Techniques",
        }

    def test_all_sections_are_lists(self):
        result = get_recommendations(ALL_LOW, {}, "Communication")
        assert all(isinstance(v, list) for v in result.values())

    def test_empty_scores_returns_empty_sections(self):
        result = get_recommendations({}, {}, None)
        assert all(len(v) == 0 for v in result.values())

    def test_optional_child_age_and_diagnoses(self):
        result = get_recommendations(
            ALL_LOW, {}, "Communication", child_age="4–6", diagnoses=["Autism Spectrum Disorder"]
        )
        assert all(isinstance(v, list) for v in result.values())

    def test_resources_have_ranking_components(self):
        result = get_recommendations(ALL_LOW, {}, "Communication")
        all_resources = result["Assessments"] + result["Professionals"]
        assert all("ranking_components" in r for r in all_resources)


class TestDomainFiltering:
    def test_low_communication_returns_communication_resources(self):
        result = get_recommendations({"Communication": 50}, {}, "Communication")
        all_resources = (
            result["Assessments"]
            + result["Professionals"]
            + result["Interventions"]
            + result["Daily Tools & Techniques"]
        )
        assert len(all_resources) > 0

    def test_high_scores_return_fewer_resources(self):
        high = {domain: 95 for domain in ALL_LOW}
        result_high = get_recommendations(high, {}, None)
        result_low = get_recommendations(ALL_LOW, {}, None)
        total_high = sum(len(v) for v in result_high.values())
        total_low = sum(len(v) for v in result_low.values())
        assert total_high <= total_low

    def test_max_10_per_section(self):
        result = get_recommendations(ALL_LOW, {}, None)
        assert all(len(v) <= 10 for v in result.values())


class TestSubdomainSupersedes:
    def test_subdomain_data_changes_results(self):
        domain_result = get_recommendations({"Communication": 50}, {}, "Communication")
        subdomain_result = get_recommendations(
            {"Communication": 50},
            {"COM.REC": 40, "COM.EXP": 40},
            "Communication",
        )
        # Subdomain filtering replaces domain filtering for matching resources,
        # so the sets may differ in size — but they should not be identical.
        domain_ids = {r["id"] for v in domain_result.values() for r in v}
        sub_ids = {r["id"] for v in subdomain_result.values() for r in v}
        assert domain_ids != sub_ids

    def test_resources_have_reason_field(self):
        result = get_recommendations(ALL_LOW, {}, "Communication")
        all_resources = result["Assessments"] + result["Professionals"]
        assert all("reason" in r for r in all_resources)
        assert all(r["reason"] is not None for r in all_resources)
        assert not any("%" in r["reason"] for r in all_resources)


class TestResourceLibraryIntegrity:
    def test_223_resources_loaded(self):
        assert len(RESOURCE_LIBRARY) == 223

    def test_all_resources_have_required_fields(self):
        required = {"id", "type", "title", "domainUnlocks", "subdomainUnlocks"}
        for r in RESOURCE_LIBRARY:
            assert required.issubset(r.keys()), f"Missing fields in {r.get('id')}"

    def test_four_resource_types_present(self):
        types = {r["type"] for r in RESOURCE_LIBRARY}
        assert types == {"Assessment", "Professional", "Intervention", "Daily Tools & Techniques"}

    def test_resource_ids_unique(self):
        ids = [r["id"] for r in RESOURCE_LIBRARY]
        assert len(ids) == len(set(ids))
