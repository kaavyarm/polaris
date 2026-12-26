# Journal suggestion eval

Checks how often Claude's suggested area and intensity match a person's judgement.

- `entries.jsonl`: 150 made-up journal entries. They were drafted by Claude, and none describe a real child. **Never add a real child's information.**
- `labels.jsonl`: the correct answers, written by a person using `label.py` before seeing any model output.
- `run_eval.py`: calls the same function the app uses and compares it with the labels.

## Run it

```bash
cd backend
.venv/bin/python evals/journal/label.py                     # stop and resume any time
.venv/bin/python -m evals.journal.run_eval --limit 3        # needs ANTHROPIC_API_KEY in backend/.env
.venv/bin/python -m evals.journal.run_eval                  # dev half: use this while editing the prompt
.venv/bin/python -m evals.journal.run_eval --split test     # test half: run once, report this number
```

## Reading the result

- Compare area accuracy with the baseline of always guessing the commonest area.
- Some entries fit two areas. "Exact or also fair" accepts either one you allowed.
- Failed calls are listed separately, because "no answer" is not a wrong answer.
- Each half has roughly 75 entries, so the ranges are wide. Small differences between prompts may be chance.

## Limits

One person's labels, on text an AI wrote. Real parents write differently, so treat the score as a check on the prompt, not proof of real-world accuracy. Summary quality is only checked for length; read a sample yourself.
