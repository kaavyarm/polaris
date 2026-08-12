# Polaris — Recommendation Algorithm

**Current version:** `2.0.0`  
**Canonical implementation:** `backend/app/logic/recommendations.py` (Python, authoritative)  
**Frontend mirror:** `frontend/src/logic/recommendationEngine.js` (JavaScript, used for offline-first rendering)

Both implementations must stay in sync. When updating one, update the other.

---

## Overview

Each resource in the library is assigned a **total score** for a given child profile. Resources are grouped into four sections (Assessments, Professionals, Interventions, Daily Tools & Techniques) and the top 10 within each section are surfaced.

---

## Ranking components

| Component | Range | Description |
|---|---|---|
| `is_primary_domain` | bool | Whether the resource directly targets the child's stated main concern |
| `signal_quality` | 1–3 | How specific the trigger is: 3 = subdomain deep-dive, 2 = domain-level, 1 = aggregate |
| `domain_priority` | 0–100 | `100 - min_unlock_threshold`; higher = more pressing support need |
| `age_compatibility` | -1, 0, +1 | -1 = age mismatch, 0 = no restriction info, +1 = match or universal |
| `diagnosis_relevance` | -1, 0, +2 | +2 = child has a matching diagnosis, 0 = universal, -1 = restricted but no match |
| `feedback_boost` | variable | Added by the feedback re-ranking layer; 0 when no helpful interactions |
| `journal_boost` | variable | Added when a detected pattern domain matches a resource's domain unlocks |

### Score formula

```
total_score = (is_primary_domain * 1000)
            + (signal_quality * 200)
            + domain_priority              # 0-100
            + (age_compatibility * 100)
            + (diagnosis_relevance * 150)
            + feedback_boost
            + journal_boost
```

The `1000` weight for primary domain ensures a matching-concern resource always outranks non-matching ones regardless of signal quality.

---

## Unlock system

A resource is eligible to appear only if it is **unlocked** by the child's scores.

- **Domain unlock:** at least one domain score ≤ the resource's threshold for that domain
- **Subdomain unlock:** at least one subdomain score ≤ the resource's threshold (only available after a deep-dive assessment)
- Aggregate keys (`_anyDomain`, `_any2Domains`, `_anySEN`, etc.) unlock on aggregate conditions across all domains

Resources with subdomain unlocks but no matching subdomain data fall back to their domain unlock check.

---

## Feedback re-ranking

Applied after the base ranking when the child has interaction history:

- **Dismissed:** resource excluded entirely from results
- **Helpful:** resources sharing domain keys with the helpful resource receive `HELPFUL_BOOST` per shared key (cumulative)
- **Tried / viewed:** no ranking effect

---

## Journal pattern boosts

Detected patterns (≥3 journal entries with intensity ≥3 in the same domain within 14 days) add a `JOURNAL_BOOST` to resources that target the pattern's domain. This surfaces support for issues the family is actively experiencing.

---

## Version history

| Version | Date | Change |
|---|---|---|
| `1.0.0` | Phase 2 | Initial port from JS — domain scores + signal quality only |
| `2.0.0` | Phase 3 | Added age compatibility, diagnosis relevance, signal quality decomposition, subdomain specificity; renamed `severity` → `domain_priority` in Phase 10 |

---

## Tuning / ablation

Run the ablation test suite to verify ranking behaviour after weight changes:

```bash
cd backend
.venv/bin/python -m pytest tests/test_ablation.py -v
```

The tests use fixed child profiles and assert that primary-domain resources outrank non-primary, subdomain-triggered resources outrank domain-triggered ones, and age/diagnosis filters work correctly. Any change to `DEFAULT_WEIGHTS` should be reflected in `ALGORITHM_VERSION`.
