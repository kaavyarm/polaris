"""Scores for the journal suggestion eval. No API calls, so it is unit tested."""

from __future__ import annotations

import hashlib
import math
from collections import Counter


def split_of(entry_id: str) -> str:
    """Stable split: change the prompt while looking at dev, and report test."""
    return "test" if int(hashlib.sha256(entry_id.encode()).hexdigest(), 16) % 2 else "dev"


def wilson(successes: int, n: int, z: float = 1.96) -> tuple[float, float]:
    """95% interval for a proportion. Unlike the usual formula, it behaves near 0% and 100%."""
    if n == 0:
        return (0.0, 0.0)
    p = successes / n
    centre = p + z * z / (2 * n)
    spread = z * math.sqrt(p * (1 - p) / n + z * z / (4 * n * n))
    return ((centre - spread) / (1 + z * z / n), (centre + spread) / (1 + z * z / n))


def rate(successes: int, n: int) -> dict:
    low, high = wilson(successes, n)
    return {"value": successes / n if n else None, "low": low, "high": high, "n": n}


def score(rows: list[dict]) -> dict:
    """
    rows: {"label": {domain_tag, also_ok, intensity}, "prediction": {domain_tag, intensity, summary}}
    Only answered entries belong here. Failed calls are reported separately, never as wrong.
    """
    n = len(rows)
    truth = [r["label"]["domain_tag"] for r in rows]
    predicted = [r["prediction"]["domain_tag"] for r in rows]
    gaps = [abs(r["label"]["intensity"] - r["prediction"]["intensity"]) for r in rows]

    f1_scores, by_area = [], {}
    for area in sorted(set(truth)):
        hits = sum(t == p == area for t, p in zip(truth, predicted))
        actual, guessed = truth.count(area), predicted.count(area)
        by_area[area] = {
            "n": actual,
            "recall": hits / actual,
            "precision": hits / guessed if guessed else None,
        }
        f1_scores.append(2 * hits / (actual + guessed))

    acceptable = sum(
        p == r["label"]["domain_tag"] or p in r["label"]["also_ok"] for p, r in zip(predicted, rows)
    )
    return {
        "area_exact": rate(sum(t == p for t, p in zip(truth, predicted)), n),
        "area_acceptable": rate(acceptable, n),
        "area_macro_f1": sum(f1_scores) / len(f1_scores) if f1_scores else None,
        "area_baseline": max(Counter(truth).values()) / n if n else None,
        "intensity_exact": rate(sum(g == 0 for g in gaps), n),
        "intensity_within_1": rate(sum(g <= 1 for g in gaps), n),
        "summary_under_20_words": rate(
            sum(len(r["prediction"]["summary"].split()) <= 20 for r in rows), n
        ),
        "by_area": by_area,
        "confusions": Counter((t, p) for t, p in zip(truth, predicted) if t != p).most_common(8),
    }
