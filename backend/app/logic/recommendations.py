"""
Recommendation engine — Algorithm version 2.0.0

Ranking components (each stored separately in recommendation_snapshots):
  - signal_quality:       3 = subdomain-triggered, 2 = domain-triggered, 1 = aggregate-triggered
  - domain_priority:      100 - min_threshold(domainUnlocks); higher = more pressing support need
  - subdomain_specificity:100 - min_threshold(subdomainUnlocks); higher = more specific evidence
  - age_compatibility:    +1 = match, 0 = universal (no restriction), -1 = mismatch
  - diagnosis_relevance:  +2 = child has a matching diagnosis, 0 = resource is universal, -1 = resource has restrictions but none match

Final score = (is_primary_domain * W_PRIMARY)
            + (signal_quality * W_SIGNAL)
            + max(domain_priority, subdomain_specificity)  # domain_priority contribution
            + (age_compatibility * W_AGE)
            + (diagnosis_relevance * W_DIAG)
"""

from __future__ import annotations

import json
from pathlib import Path

_SHARED = Path(__file__).parents[3] / "shared"

with open(_SHARED / "resource_library.json") as f:
    RESOURCE_LIBRARY: list[dict] = json.load(f)

with open(_SHARED / "resource_metadata.json") as f:
    _raw_meta = json.load(f)
    RESOURCE_METADATA: dict[str, dict] = {
        k: v for k, v in _raw_meta.items() if not k.startswith("_")
    }

ALGORITHM_VERSION = "2.0.0"
MAX_PER_SECTION = 10

# Ranking weights — these are the tunable parameters for the ablation framework
DEFAULT_WEIGHTS = {
    "primary_domain": 1000,
    "signal": 200,  # per signal_quality point (0-3)
    "age": 100,  # per age_compatibility point (-1, 0, +1)
    "diagnosis": 150,  # per diagnosis_relevance point (-1, 0, +2)
}

DOMAIN_ABBREV = {
    "Communication": "COM",
    "Social Interaction": "SOC",
    "Repetitive Behaviors": "RRB",
    "Sensory Processing": "SEN",
    "Emotional Regulation": "EMO",
    "Daily Function": "DLY",
}

CONCERN_TO_DOMAIN = {
    "Communication": "Communication",
    "Social interaction": "Social Interaction",
    "Behavior or meltdowns": "Emotional Regulation",
    "Sensory difficulties": "Sensory Processing",
    "Sleep": "Daily Function",
    "Eating": "Daily Function",
    "School or learning": "Daily Function",
    "Daily routines": "Daily Function",
    "Attention or hyperactivity": "Emotional Regulation",
}

HELPFUL_BOOST = 300
JOURNAL_BOOST = 250  # applied to resources in a domain with an active journal pattern
AGGREGATE_DOMAIN_KEYS = {"_anyDomain", "_any2Domains", "_any3Domains"}

AGGREGATE_SUBDOMAIN_KEYS = {
    "_anySubdomain",
    "_any2Subdomains",
    "_any3Subdomains",
    "_multipleSubdomains",
    "_anySEN",
}

SUBDOMAIN_NAMES = {
    "COM.REC": "Receptive language",
    "COM.EXP": "Expressive language",
    "COM.FUNC": "Functional communication",
    "COM.AAC": "AAC / alternative communication",
    "COM.PRAG": "Pragmatic language",
    "SOC.JA": "Joint attention",
    "SOC.RECIP": "Social reciprocity",
    "SOC.PEER": "Peer interaction",
    "SOC.IMIT": "Imitation",
    "SOC.CUES": "Reading social cues",
    "RRB.REP": "Repetitive actions",
    "RRB.RIGID": "Flexibility",
    "RRB.TRANS": "Handling transitions",
    "RRB.PLAY": "Play flexibility",
    "RRB.INTEREST": "Restricted interests",
    "SEN.AUD": "Auditory sensitivity",
    "SEN.TACT": "Tactile sensitivity",
    "SEN.VIS": "Visual sensitivity",
    "SEN.ORAL": "Oral sensory",
    "SEN.SEEK": "Sensory seeking",
    "SEN.OVERLOAD": "Sensory overload",
    "SEN.INTERO": "Interoception",
    "EMO.MELT": "Meltdowns",
    "EMO.RECOVER": "Recovery from upsets",
    "EMO.TRIG": "Emotional triggers",
    "EMO.COPING": "Coping skills",
    "EMO.ANX": "Anxiety",
    "EMO.SAFETY": "Safety concerns",
    "DLY.SLEEP": "Sleep",
    "DLY.TRANS": "Daily transitions",
    "DLY.SELFCARE": "Self-care",
    "DLY.HYGIENE": "Hygiene",
    "DLY.FEED": "Feeding",
    "DLY.ROUTINE": "Daily routines",
    "DLY.SCHOOL": "School functioning",
}


# ── Unlock condition checks ──────────────────────────────────────────────────


def _check_domain(domain_unlocks: dict, domain_scores: dict) -> bool:
    for key, threshold in domain_unlocks.items():
        if key == "_anyDomain":
            if any(s <= threshold for s in domain_scores.values()):
                return True
        elif key == "_any2Domains":
            if sum(1 for s in domain_scores.values() if s <= threshold) >= 2:
                return True
        elif key == "_any3Domains":
            if sum(1 for s in domain_scores.values() if s <= threshold) >= 3:
                return True
        elif domain_scores.get(key, 101) <= threshold:
            return True
    return False


def _check_subdomain(subdomain_unlocks: dict, sub_scores: dict) -> bool:
    for key, threshold in subdomain_unlocks.items():
        if key in ("_anySubdomain", "_multipleSubdomains"):
            if any(s <= threshold for s in sub_scores.values()):
                return True
        elif key == "_any2Subdomains":
            if sum(1 for s in sub_scores.values() if s <= threshold) >= 2:
                return True
        elif key == "_any3Subdomains":
            if sum(1 for s in sub_scores.values() if s <= threshold) >= 3:
                return True
        elif key == "_anySEN":
            if any(s <= threshold for k, s in sub_scores.items() if k.startswith("SEN.")):
                return True
        elif sub_scores.get(key, 101) <= threshold:
            return True
    return False


def _can_use_subdomains(subdomain_unlocks: dict, sub_scores: dict) -> bool:
    if not sub_scores:
        return False
    sub_keys = set(sub_scores.keys())
    for key in subdomain_unlocks:
        if key in AGGREGATE_SUBDOMAIN_KEYS:
            if key == "_anySEN":
                if any(k.startswith("SEN.") for k in sub_keys):
                    return True
            else:
                return True
        else:
            prefix = key.split(".")[0]
            if any(k.startswith(prefix + ".") for k in sub_keys):
                return True
    return False


# ── Ranking components ───────────────────────────────────────────────────────


def _signal_quality(resource: dict, sub_scores: dict) -> int:
    """3 = subdomain-triggered, 2 = domain-triggered, 1 = aggregate key."""
    unlocks = resource["subdomainUnlocks"]
    if _can_use_subdomains(unlocks, sub_scores):
        # Check if any aggregate key is the primary match
        for key in unlocks:
            if key in AGGREGATE_SUBDOMAIN_KEYS:
                return (
                    1  # aggregate subdomain key = lowest quality even if subdomain data available
                )
        return 3  # specific subdomain code triggered
    # Domain-level trigger
    for key in resource["domainUnlocks"]:
        if key in ("_anyDomain", "_any2Domains", "_any3Domains"):
            return 1  # aggregate domain key
    return 2  # specific domain triggered


def _min_threshold(unlocks: dict) -> int:
    nums = [v for v in unlocks.values() if isinstance(v, (int, float))]
    return int(min(nums)) if nums else 100


def _domain_priority(resource: dict) -> int:
    """0-100; higher = more pressing support need (lower score threshold = higher urgency)."""
    domain_sev = 100 - _min_threshold(resource["domainUnlocks"])
    sub_sev = 100 - _min_threshold(resource["subdomainUnlocks"])
    return max(domain_sev, sub_sev)


def _age_compatibility(resource_id: str, child_age: str | None) -> int:
    """
    +1 = resource's ageRange is empty (universal) or includes child's age
     0 = no child age available
    -1 = child's age is NOT in resource's ageRange (and ageRange is non-empty)
    """
    if child_age is None:
        return 0
    meta = RESOURCE_METADATA.get(resource_id, {})
    age_range = meta.get("ageRange", [])
    if not age_range:
        return 1  # universal
    return 1 if child_age in age_range else -1


def _diagnosis_relevance(resource_id: str, diagnoses: list[str] | None) -> int:
    """
    +2 = child has at least one matching diagnosis
     0 = resource has no diagnosis restriction (universal)
    -1 = resource has restrictions but none match the child's diagnoses
    """
    meta = RESOURCE_METADATA.get(resource_id, {})
    relevant = meta.get("relevantDiagnoses", [])
    if not relevant:
        return 0  # universal
    if not diagnoses:
        return 0  # no diagnosis info — treat as neutral
    if any(d in relevant for d in diagnoses):
        return 2
    return -1


def _compute_components(
    resource: dict,
    domain_scores: dict,
    sub_scores: dict,
    primary_domain: str | None,
    child_age: str | None,
    diagnoses: list[str] | None,
) -> dict:
    abbrev = DOMAIN_ABBREV.get(primary_domain or "", "")
    is_primary = bool(primary_domain) and (
        primary_domain in resource["domainUnlocks"]
        or any(k.startswith(abbrev + ".") for k in resource["subdomainUnlocks"])
    )
    sq = _signal_quality(resource, sub_scores)
    sev = _domain_priority(resource)
    age = _age_compatibility(resource["id"], child_age)
    diag = _diagnosis_relevance(resource["id"], diagnoses)

    return {
        "is_primary_domain": is_primary,
        "signal_quality": sq,  # 1-3
        "domain_priority": sev,  # 0-100
        "age_compatibility": age,  # -1, 0, +1
        "diagnosis_relevance": diag,  # -1, 0, +2
    }


def _total_score(components: dict, weights: dict = DEFAULT_WEIGHTS) -> int:
    return (
        (components["is_primary_domain"] * weights["primary_domain"])
        + (components["signal_quality"] * weights["signal"])
        + components["domain_priority"]
        + (components["age_compatibility"] * weights["age"])
        + (components["diagnosis_relevance"] * weights["diagnosis"])
    )


# ── Provenance string ────────────────────────────────────────────────────────


def _level_text(score: int) -> str:
    """Families see support levels, never raw scores (docs/responsible_design.md).
    Thresholds match SUPPORT_THRESHOLDS in the frontend."""
    if score >= 80:
        return "lower support need"
    if score >= 50:
        return "moderate support need"
    return "higher support need"


def _build_provenance(
    resource: dict,
    domain_scores: dict,
    sub_scores: dict,
    components: dict,
    diagnoses: list[str] | None,
) -> str | None:
    parts: list[str] = []

    # Primary trigger (score signal)
    sq = components["signal_quality"]
    if sq == 3 and sub_scores:
        # Find the specific subdomain that triggered
        for key, threshold in resource["subdomainUnlocks"].items():
            if key not in AGGREGATE_SUBDOMAIN_KEYS and sub_scores.get(key, 101) <= threshold:
                name = SUBDOMAIN_NAMES.get(key, key)
                parts.append(f"{name}: {_level_text(sub_scores[key])} (deep-dive)")
                break
        if not parts:
            match = next(((k, s) for k, s in sub_scores.items() if s <= 80), None)
            if match:
                name = SUBDOMAIN_NAMES.get(match[0], match[0])
                parts.append(f"{name}: {_level_text(match[1])} (deep-dive)")
    elif sq >= 2:
        for key, threshold in resource["domainUnlocks"].items():
            if key not in ("_anyDomain", "_any2Domains", "_any3Domains"):
                if domain_scores.get(key, 101) <= threshold:
                    parts.append(f"{key}: {_level_text(domain_scores[key])}")
                    break
        if not parts:
            match = next(((k, s) for k, s in domain_scores.items() if s <= 80), None)
            if match:
                parts.append(f"{match[0]}: {_level_text(match[1])}")
    else:
        parts.append("Multiple support areas")

    # Diagnosis signal
    if components["diagnosis_relevance"] == 2 and diagnoses:
        meta = RESOURCE_METADATA.get(resource["id"], {})
        relevant = meta.get("relevantDiagnoses", [])
        matched_dx = [d for d in diagnoses if d in relevant]
        if matched_dx:
            parts.append(f"matches {matched_dx[0]}")

    # Age compatibility signal (only worth mentioning if it's a match, not just universal)
    if components["age_compatibility"] == 1:
        meta = RESOURCE_METADATA.get(resource["id"], {})
        if meta.get("ageRange"):  # non-empty = a specific age-matched resource
            parts.append("age-appropriate")

    return " · ".join(parts) if parts else None


# ── Feedback helpers ──────────────────────────────────────────────────────────


def compute_feedback_boosts(helpful_ids: set[str]) -> dict[str, int]:
    """
    For each resource marked helpful, give a HELPFUL_BOOST to other resources
    sharing at least one specific (non-aggregate) domain unlock key.
    """
    boosts: dict[str, int] = {}
    resource_map = {r["id"]: r for r in RESOURCE_LIBRARY}

    for helpful_id in helpful_ids:
        helpful = resource_map.get(helpful_id)
        if not helpful:
            continue
        helpful_keys = {k for k in helpful["domainUnlocks"] if k not in AGGREGATE_DOMAIN_KEYS}
        if not helpful_keys:
            continue

        for resource in RESOURCE_LIBRARY:
            if resource["id"] == helpful_id:
                continue
            resource_keys = {k for k in resource["domainUnlocks"] if k not in AGGREGATE_DOMAIN_KEYS}
            if helpful_keys & resource_keys:
                boosts[resource["id"]] = boosts.get(resource["id"], 0) + HELPFUL_BOOST

    return boosts


def compute_journal_boosts(active_pattern_domains: set[str]) -> dict[str, int]:
    """
    For each domain with an active journal pattern, boost resources that unlock
    on that specific domain by JOURNAL_BOOST.
    """
    boosts: dict[str, int] = {}
    for resource in RESOURCE_LIBRARY:
        resource_keys = {k for k in resource["domainUnlocks"] if k not in AGGREGATE_DOMAIN_KEYS}
        if resource_keys & active_pattern_domains:
            boosts[resource["id"]] = boosts.get(resource["id"], 0) + JOURNAL_BOOST
    return boosts


# ── Public API ───────────────────────────────────────────────────────────────


def get_recommendations(
    domain_scores: dict,
    subdomain_scores: dict,
    main_concern: str | None,
    child_age: str | None = None,
    diagnoses: list[str] | None = None,
    weights: dict | None = None,
    dismissed_ids: set[str] | None = None,
    feedback_boosts: dict[str, int] | None = None,
    journal_boosts: dict[str, int] | None = None,
) -> dict:
    """
    Returns sections with each resource annotated with:
      - reason: human-readable provenance string
      - ranking_components: decomposed score dict for storage + ablation

    dismissed_ids:  resource IDs to exclude entirely (state=dismissed)
    feedback_boosts: per-resource score additions derived from helpful interactions
    journal_boosts:  per-resource score additions derived from active journal patterns
    """
    w = weights or DEFAULT_WEIGHTS
    sub_scores = subdomain_scores or {}
    primary_domain = CONCERN_TO_DOMAIN.get(main_concern or "", None)
    _dismissed = dismissed_ids or set()
    _boosts = {}
    for source in (feedback_boosts, journal_boosts):
        if source:
            for rid, amt in source.items():
                _boosts[rid] = _boosts.get(rid, 0) + amt

    matched = []
    for resource in RESOURCE_LIBRARY:
        if resource["id"] in _dismissed:
            continue

        use_sub = _can_use_subdomains(resource["subdomainUnlocks"], sub_scores)
        passes = (
            _check_subdomain(resource["subdomainUnlocks"], sub_scores)
            if use_sub
            else _check_domain(resource["domainUnlocks"], domain_scores)
        )
        if not passes:
            continue

        components = _compute_components(
            resource, domain_scores, sub_scores, primary_domain, child_age, diagnoses
        )
        score = _total_score(components, w) + _boosts.get(resource["id"], 0)
        reason = _build_provenance(resource, domain_scores, sub_scores, components, diagnoses)

        matched.append(
            {
                **resource,
                "reason": reason,
                "ranking_components": {**components, "total_score": score},
            }
        )

    matched.sort(key=lambda r: r["ranking_components"]["total_score"], reverse=True)

    return {
        "Assessments": [r for r in matched if r["type"] == "Assessment"][:MAX_PER_SECTION],
        "Professionals": [r for r in matched if r["type"] == "Professional"][:MAX_PER_SECTION],
        "Interventions": [r for r in matched if r["type"] == "Intervention"][:MAX_PER_SECTION],
        "Daily Tools & Techniques": [r for r in matched if r["type"] == "Daily Tools & Techniques"][
            :MAX_PER_SECTION
        ],
    }
