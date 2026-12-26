"""
Label the journal entries by hand, in the terminal. Stop any time (q); it resumes where you left off.

    cd backend && .venv/bin/python evals/journal/label.py

Label before you look at any model output, so your answers aren't nudged by its.
"""

import json
import random
from pathlib import Path

HERE = Path(__file__).parent
ENTRIES = HERE / "entries.jsonl"
LABELS = HERE / "labels.jsonl"

AREAS = {
    "1": "Communication",
    "2": "Social Interaction",
    "3": "Repetitive Behaviors",
    "4": "Sensory Processing",
    "5": "Emotional Regulation",
    "6": "Daily Function",
    "7": "Other",
}
INTENSITY = "1 barely noticeable · 2 mild · 3 moderate · 4 significant · 5 most intense ever"


def read_jsonl(path: Path) -> list[dict]:
    if not path.exists():
        return []
    return [json.loads(line) for line in path.read_text().splitlines() if line.strip()]


def ask(prompt: str, valid) -> str | None:
    while True:
        answer = input(prompt).strip().lower()
        if answer == "q":
            return None
        if valid(answer):
            return answer
        print("  Not a valid answer.")


def main() -> None:
    entries = read_jsonl(ENTRIES)
    done = {row["id"] for row in read_jsonl(LABELS)}
    todo = [e for e in entries if e["id"] not in done]
    random.Random(7).shuffle(todo)  # the file is grouped by theme; shuffling avoids runs
    print("Areas:", " · ".join(f"{k} {v}" for k, v in AREAS.items()))
    print(
        "Pick the area that drove the moment. Add a second digit if another is also fair (e.g. 45)."
    )
    print("Intensity:", INTENSITY, "\n")

    for n, entry in enumerate(todo, len(done) + 1):
        print(f"[{n}/{len(entries)}] {entry['text']}")
        areas = ask("  area:      ", lambda a: 1 <= len(a) <= 2 and set(a) <= set(AREAS))
        if areas is None:
            break
        intensity = ask("  intensity: ", lambda a: a in {"1", "2", "3", "4", "5"})
        if intensity is None:
            break
        row = {
            "id": entry["id"],
            "domain_tag": AREAS[areas[0]],
            "also_ok": [AREAS[a] for a in areas[1:] if a != areas[0]],
            "intensity": int(intensity),
        }
        with LABELS.open("a") as f:
            f.write(json.dumps(row) + "\n")
        print()
    print(
        f"\nLabelled {len(read_jsonl(LABELS))} of {len(entries)}. Fix a mistake by editing {LABELS.name}."
    )


if __name__ == "__main__":
    main()
