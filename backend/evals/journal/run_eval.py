"""
Score journal suggestions against your labels, using the same code the app runs.

    cd backend && .venv/bin/python -m evals.journal.run_eval --limit 3     # check it works
    cd backend && .venv/bin/python -m evals.journal.run_eval               # dev half
    cd backend && .venv/bin/python -m evals.journal.run_eval --split test  # the number to report

This calls the Claude API and costs money. Every result is saved in evals/journal/runs/.
"""

from __future__ import annotations

import argparse
import asyncio
import json
from datetime import datetime
from pathlib import Path

from app.config import settings
from app.services import journal_ai_service as ai
from evals.journal.label import ENTRIES, LABELS, read_jsonl
from evals.journal.scoring import score, split_of

RUNS = Path(__file__).parent / "runs"


async def run(entries: list[dict], labels: dict[str, dict], concurrency: int) -> list[dict]:
    gate = asyncio.Semaphore(concurrency)

    async with ai.make_client() as base:
        # Unlike a waiting parent, the eval can afford to retry rate limits
        client = base.with_options(max_retries=5, timeout=60.0)

        async def one(entry: dict) -> dict:
            row = {**entry, "label": labels[entry["id"]]}
            async with gate:
                try:
                    result = await ai.suggest(client, entry["text"])
                except ai.SuggestionUnavailable as exc:
                    return {**row, "error": str(exc)}
            return {
                **row,
                "prediction": result.suggestion.model_dump(),
                "model": result.model,
                "input_tokens": result.input_tokens,
                "output_tokens": result.output_tokens,
            }

        return await asyncio.gather(*(one(e) for e in entries))


def show(name: str, r: dict) -> None:
    print(f"  {name:<28}{r['value']:.0%}   (95% CI {r['low']:.0%}–{r['high']:.0%}, n={r['n']})")


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--split", choices=["dev", "test", "all"], default="dev")
    parser.add_argument("--limit", type=int)
    parser.add_argument("--concurrency", type=int, default=5)
    args = parser.parse_args()

    labels = {row["id"]: row for row in read_jsonl(LABELS)}
    entries = [e for e in read_jsonl(ENTRIES) if e["id"] in labels]
    if args.split != "all":
        entries = [e for e in entries if split_of(e["id"]) == args.split]
    entries = entries[: args.limit]
    if not entries:
        raise SystemExit("No labelled entries. Run evals/journal/label.py first.")

    rows = asyncio.run(run(entries, labels, args.concurrency))
    answered = [r for r in rows if "prediction" in r]
    failed = [r for r in rows if "error" in r]

    RUNS.mkdir(exist_ok=True)
    out = RUNS / f"{datetime.now():%Y%m%d-%H%M%S}-{args.split}.json"
    metrics = score(answered) if answered else None
    config = {
        "model": settings.journal_ai_model,
        "prompt_version": ai.PROMPT_VERSION,
        "prompt": ai.SYSTEM_PROMPT,
        "split": args.split,
    }
    report = {"config": config, "metrics": metrics, "rows": rows}
    out.write_text(json.dumps(report, indent=2, ensure_ascii=False))

    print(f"\n{settings.journal_ai_model}, prompt v{ai.PROMPT_VERSION}, {args.split} split")
    print(f"  answered {len(answered)}, no suggestion {len(failed)} (not counted as wrong)")
    for r in failed:
        print(f"    {r['id']}: {r['error']}")
    if not metrics:
        raise SystemExit("Nothing to score.")
    show("area, exact match", metrics["area_exact"])
    show("area, exact or also fair", metrics["area_acceptable"])
    print(
        f"  {'always guess commonest area':<28}{metrics['area_baseline']:.0%}   (baseline to beat)"
    )
    print(f"  {'area, macro F1':<28}{metrics['area_macro_f1']:.2f}")
    show("intensity, exact", metrics["intensity_exact"])
    show("intensity, within 1", metrics["intensity_within_1"])
    show("summary, 20 words or fewer", metrics["summary_under_20_words"])
    print("\n  By area (your label):")
    for area, a in metrics["by_area"].items():
        print(f"    {area:<22} found {a['recall']:.0%} of {a['n']}")
    for (label, guess), count in metrics["confusions"]:
        print(f"    {count} × you: {label} → Claude: {guess}")
    other = {r["model"] for r in answered if r["model"] != settings.journal_ai_model}
    if other:
        print(f"\n  Note: some answers came from {', '.join(sorted(other))}.")
    tokens = [sum(r[k] for r in answered) for k in ("input_tokens", "output_tokens")]
    print(f"\n  Tokens: {tokens[0]:,} in, {tokens[1]:,} out\n  Saved to {out}")


if __name__ == "__main__":
    main()
