import pytest

from evals.journal.label import AREAS, ENTRIES, read_jsonl
from evals.journal.scoring import score, split_of, wilson


def _row(area, intensity, guess=None, guess_intensity=None, also_ok=()):
    return {
        "label": {"domain_tag": area, "also_ok": list(also_ok), "intensity": intensity},
        "prediction": {
            "domain_tag": guess or area,
            "intensity": guess_intensity or intensity,
            "summary": "Short.",
        },
    }


def test_perfect_answers_score_100_percent():
    result = score([_row(area, 3) for area in AREAS.values()])
    assert result["area_exact"]["value"] == result["area_macro_f1"] == 1
    assert result["intensity_exact"]["value"] == 1


def test_constant_guess_scores_only_the_baseline():
    rows = [_row(area, 3, guess="Other") for area in AREAS.values()]
    result = score(rows)
    assert result["area_exact"]["value"] == pytest.approx(result["area_baseline"])
    assert result["area_macro_f1"] < 0.1


def test_second_fair_area_and_near_intensity_are_counted_separately():
    row = _row("Sensory Processing", 4, "Emotional Regulation", 3, ["Emotional Regulation"])
    result = score([row])
    assert result["area_exact"]["value"] == 0
    assert result["area_acceptable"]["value"] == 1
    assert result["intensity_exact"]["value"] == 0
    assert result["intensity_within_1"]["value"] == 1


def test_wilson_interval_is_sensible():
    low, high = wilson(50, 50)
    assert 0.9 < low < high <= 1.0001


def test_entries_are_unique_unlabelled_and_split_roughly_in_half():
    entries = read_jsonl(ENTRIES)
    assert len({e["text"] for e in entries}) == len({e["id"] for e in entries}) == 150
    assert all(set(e) == {"id", "text"} for e in entries)
    assert 60 <= sum(split_of(e["id"]) == "test" for e in entries) <= 90
