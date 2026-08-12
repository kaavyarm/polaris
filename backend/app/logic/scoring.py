"""
Python port of frontend/src/logic/scoringEngine.js and domainAssessmentEngine.js.
Server is the authoritative scorer — results here must match the JS engine output.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

_SHARED = Path(__file__).parents[3] / "shared"

with open(_SHARED / "universal_questions.json") as f:
    UNIVERSAL_QUESTIONS: list[dict] = json.load(f)

with open(_SHARED / "domain_assessment_questions.json") as f:
    DOMAIN_ASSESSMENT_QUESTIONS: dict[str, list[dict]] = json.load(f)

SCALE_VALUES = {
    "Never": 1,
    "Rarely": 2,
    "Sometimes": 3,
    "Often": 4,
    "Almost always": 5,
}

POSITIVE_SCORES = {
    "Never": 0,
    "Rarely": 1,
    "Sometimes": 2.5,
    "Often": 4,
    "Almost always": 5,
}

NEGATIVE_SCORES = {
    "Never": 5,
    "Rarely": 4,
    "Sometimes": 2.5,
    "Often": 1,
    "Almost always": 0,
}

SUPPORT_LOWER = 80
SUPPORT_MODERATE = 50


def score_scale(answer: str, direction: str) -> float:
    if direction == "negative":
        return NEGATIVE_SCORES.get(answer, 2.5)
    return POSITIVE_SCORES.get(answer, 2.5)


def calculate_section_scores(
    questions: list[dict], answers: dict[str, Any]
) -> dict[str, int]:
    """
    Aggregate scale/choice answers into per-category percentage scores.
    Matches JS calculateSectionScores exactly.
    """
    sections: dict[str, dict] = {}

    for q in questions:
        answer = answers.get(q["id"])
        if answer is None:
            continue

        score: float | None = None
        max_score = 5.0

        if q.get("type") == "scale":
            score = score_scale(answer, q.get("direction", "positive"))
        elif "scoreMap" in q:
            score = q["scoreMap"].get(answer)

        if score is None:
            continue

        cat = q["category"]
        if cat not in sections:
            sections[cat] = {"score": 0.0, "max_score": 0.0}
        sections[cat]["score"] += score
        sections[cat]["max_score"] += max_score

    return {
        cat: round((data["score"] / data["max_score"]) * 100)
        for cat, data in sections.items()
        if data["max_score"] > 0
    }


def calculate_universal_scores(answers: dict[str, Any]) -> dict[str, int]:
    """Score the universal phase answers into domain-level percentages."""
    return calculate_section_scores(UNIVERSAL_QUESTIONS, answers)


def calculate_subdomain_scores(domain: str, answers: dict[int, str]) -> dict[str, int]:
    """
    Score a completed domain deep-dive into subdomain-level percentages.
    answers keys are integer indices (0-based question position).
    Matches JS calculateSubdomainScores exactly.
    """
    questions = DOMAIN_ASSESSMENT_QUESTIONS.get(domain, [])
    totals: dict[str, dict] = {}

    for i, q in enumerate(questions):
        raw = answers.get(i)
        if raw is None:
            continue
        val = SCALE_VALUES.get(raw, 3)
        contribution = val if q["direction"] == "positive" else 6 - val

        for sub, weight in q["subdomainWeights"].items():
            if sub not in totals:
                totals[sub] = {"points": 0.0, "max": 0.0}
            totals[sub]["points"] += contribution * weight
            totals[sub]["max"] += 5 * weight

    return {
        k: round((v["points"] / v["max"]) * 100)
        for k, v in totals.items()
        if v["max"] > 0
    }


def get_support_level(score: int) -> str:
    if score >= SUPPORT_LOWER:
        return "lower"
    if score >= SUPPORT_MODERATE:
        return "moderate"
    return "higher"
