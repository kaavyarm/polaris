"""Unit tests for the Python scoring engine port."""

from app.logic.scoring import (
    UNIVERSAL_QUESTIONS,
    calculate_section_scores,
    calculate_subdomain_scores,
    calculate_universal_scores,
    get_support_level,
    score_scale,
)


class TestScoreScale:
    def test_positive_never_is_zero(self):
        assert score_scale("Never", "positive") == 0

    def test_positive_always_is_five(self):
        assert score_scale("Almost always", "positive") == 5

    def test_negative_never_is_five(self):
        assert score_scale("Never", "negative") == 5

    def test_negative_always_is_zero(self):
        assert score_scale("Almost always", "negative") == 0

    def test_sometimes_is_midpoint_for_both_directions(self):
        assert score_scale("Sometimes", "positive") == 2.5
        assert score_scale("Sometimes", "negative") == 2.5


class TestCalculateSectionScores:
    def test_empty_answers_returns_empty(self):
        result = calculate_section_scores(UNIVERSAL_QUESTIONS, {})
        assert result == {}

    def test_single_scale_question(self):
        questions = [
            {"id": "q1", "category": "Communication", "type": "scale", "direction": "positive"}
        ]
        result = calculate_section_scores(questions, {"q1": "Almost always"})
        assert result == {"Communication": 100}

    def test_score_map_question(self):
        questions = [
            {
                "id": "q1",
                "category": "Communication",
                "type": "choice",
                "scoreMap": {"A": 5, "B": 2.5},
            }
        ]
        result = calculate_section_scores(questions, {"q1": "A"})
        assert result == {"Communication": 100}

    def test_unanswered_question_excluded(self):
        questions = [
            {"id": "q1", "category": "Communication", "type": "scale", "direction": "positive"},
            {"id": "q2", "category": "Communication", "type": "scale", "direction": "positive"},
        ]
        result = calculate_section_scores(questions, {"q1": "Often"})
        assert result == {"Communication": 80}

    def test_multi_question_ignored(self):
        questions = [{"id": "q1", "category": "Child Profile", "type": "multi"}]
        result = calculate_section_scores(questions, {"q1": ["A", "B"]})
        assert result == {}

    def test_choice_question_without_score_map_ignored(self):
        questions = [
            {"id": "q1", "category": "Child Profile", "type": "choice", "options": ["A", "B"]}
        ]
        result = calculate_section_scores(questions, {"q1": "A"})
        assert result == {}

    def test_multiple_categories(self, universal_answers):
        result = calculate_universal_scores(universal_answers)
        assert "Communication" in result
        assert "Social Interaction" in result
        assert "Sensory Processing" in result
        assert all(0 <= v <= 100 for v in result.values())

    def test_all_perfect_scale_answers(self):
        scale_questions = [q for q in UNIVERSAL_QUESTIONS if q.get("type") == "scale"]
        answers = {
            q["id"]: ("Almost always" if q.get("direction") == "positive" else "Never")
            for q in scale_questions
        }
        result = calculate_section_scores(scale_questions, answers)
        assert all(v == 100 for v in result.values())

    def test_all_worst_scale_answers(self):
        scale_questions = [q for q in UNIVERSAL_QUESTIONS if q.get("type") == "scale"]
        answers = {
            q["id"]: ("Never" if q.get("direction") == "positive" else "Almost always")
            for q in scale_questions
        }
        result = calculate_section_scores(scale_questions, answers)
        assert all(v == 0 for v in result.values())


class TestCalculateSubdomainScores:
    def test_empty_domain_returns_empty(self):
        result = calculate_subdomain_scores("NonExistentDomain", {})
        assert result == {}

    def test_scores_are_percentages(self):
        answers = {i: "Sometimes" for i in range(20)}
        result = calculate_subdomain_scores("Communication", answers)
        assert all(0 <= v <= 100 for v in result.values())

    def test_all_positive_answers_score_high_for_positive_questions(self):
        from app.logic.scoring import DOMAIN_ASSESSMENT_QUESTIONS

        questions = DOMAIN_ASSESSMENT_QUESTIONS.get("Communication", [])
        answers = {
            i: ("Almost always" if q["direction"] == "positive" else "Never")
            for i, q in enumerate(questions)
        }
        result = calculate_subdomain_scores("Communication", answers)
        assert all(v >= 90 for v in result.values())

    def test_partial_answers_produce_partial_scores(self):
        answers = {0: "Often", 1: "Rarely"}
        result = calculate_subdomain_scores("Communication", answers)
        assert len(result) > 0

    def test_returns_known_subdomain_codes(self):
        answers = {i: "Sometimes" for i in range(20)}
        result = calculate_subdomain_scores("Communication", answers)
        # Questions may have cross-domain subdomain weights (e.g. COM questions weighting SOC codes)
        valid_prefixes = {"COM", "SOC", "RRB", "SEN", "EMO", "DLY"}
        assert all(k.split(".")[0] in valid_prefixes for k in result)


class TestGetSupportLevel:
    def test_80_and_above_is_lower(self):
        assert get_support_level(80) == "lower"
        assert get_support_level(100) == "lower"

    def test_50_to_79_is_moderate(self):
        assert get_support_level(50) == "moderate"
        assert get_support_level(79) == "moderate"

    def test_below_50_is_higher(self):
        assert get_support_level(49) == "higher"
        assert get_support_level(0) == "higher"
