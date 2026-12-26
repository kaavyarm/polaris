/**
 * Recommendation engine — Algorithm version 2.0.0
 *
 * Ranking components:
 *   signal_quality:       3 = subdomain-triggered, 2 = domain-triggered, 1 = aggregate key
 *   severity:             100 - min_threshold; higher = more pressing
 *   age_compatibility:    +1 = match/universal, -1 = mismatch
 *   diagnosis_relevance:  +2 = matching dx, 0 = universal, -1 = restricted but no match
 */

import { getSupportLevel } from "./scoringEngine";
import { resourceLibrary } from "../data/resourceLibrary";
import type {
  Domain,
  RankingComponents,
  Recommendation,
  Recommendations,
  Resource,
  Scores,
  Unlocks,
} from "../types/domain";

interface ResourceMetadata {
  ageRange?: string[];
  relevantDiagnoses?: string[];
}

// Resources with age or diagnosis restrictions (others are universal)
const RESOURCE_METADATA: Partial<Record<string, ResourceMetadata>> = {
  ASMT_005: { relevantDiagnoses: ["Autism Spectrum Disorder", "Global developmental delay", "Cerebral palsy", "Down syndrome", "Fragile X syndrome"] },
  ASMT_018: { ageRange: ["Under 2", "2–3", "4–6"], relevantDiagnoses: ["Sensory processing difficulties", "Autism Spectrum Disorder"] },
  ASMT_027: { ageRange: ["Under 2", "2–3", "4–6", "7–10"] },
  ASMT_028: { ageRange: ["Under 2", "2–3", "4–6"], relevantDiagnoses: ["Sensory processing difficulties", "Autism Spectrum Disorder"] },
  ASMT_033: { relevantDiagnoses: ["Autism Spectrum Disorder", "Under evaluation"] },
  ASMT_034: { ageRange: ["7–10", "11–13", "14+"] },
  ASMT_035: { ageRange: ["7–10", "11–13", "14+"], relevantDiagnoses: ["ADHD", "Autism Spectrum Disorder"] },
  ASMT_037: { ageRange: ["4–6", "7–10", "11–13", "14+"] },
  ASMT_038: { ageRange: ["4–6", "7–10", "11–13", "14+"], relevantDiagnoses: ["ADHD"] },
  PROF_002: { relevantDiagnoses: ["Autism Spectrum Disorder", "Global developmental delay", "Cerebral palsy", "Down syndrome", "Fragile X syndrome"] },
  PROF_007: { ageRange: ["Under 2", "2–3", "4–6"], relevantDiagnoses: ["Sensory processing difficulties", "Autism Spectrum Disorder"] },
  PROF_008: { ageRange: ["Under 2", "2–3", "4–6", "7–10"] },
  PROF_011: { relevantDiagnoses: ["Autism Spectrum Disorder"] },
  PROF_012: { ageRange: ["4–6", "7–10", "11–13", "14+"], relevantDiagnoses: ["Anxiety", "Autism Spectrum Disorder"] },
  PROF_016: { ageRange: ["Under 2", "2–3"] },
  PROF_017: { ageRange: ["7–10", "11–13", "14+"] },
  PROF_018: { ageRange: ["7–10", "11–13", "14+"] },
  PROF_019: { ageRange: ["7–10", "11–13", "14+"] },
  PROF_020: { ageRange: ["Under 2", "2–3", "4–6"] },
  INT_009: { relevantDiagnoses: ["Autism Spectrum Disorder", "Global developmental delay", "Cerebral palsy", "Down syndrome", "Fragile X syndrome"] },
  INT_010: { relevantDiagnoses: ["Autism Spectrum Disorder", "Global developmental delay"] },
};

const WEIGHTS = {
  primaryDomain: 1000,
  signal: 200,
  age: 100,
  diagnosis: 150,
};

const DOMAIN_ABBREV: Record<Domain, string> = {
  Communication: "COM",
  "Social Interaction": "SOC",
  "Repetitive Behaviors": "RRB",
  "Sensory Processing": "SEN",
  "Emotional Regulation": "EMO",
  "Daily Function": "DLY",
};

const CONCERN_TO_DOMAIN: Partial<Record<string, Domain>> = {
  Communication: "Communication",
  "Social interaction": "Social Interaction",
  "Behavior or meltdowns": "Emotional Regulation",
  "Sensory difficulties": "Sensory Processing",
  Sleep: "Daily Function",
  Eating: "Daily Function",
  "School or learning": "Daily Function",
  "Daily routines": "Daily Function",
  "Attention or hyperactivity": "Emotional Regulation",
};

const AGGREGATE_SUBDOMAIN_KEYS = new Set([
  "_anySubdomain", "_any2Subdomains", "_any3Subdomains",
  "_multipleSubdomains", "_anySEN",
]);

const SUBDOMAIN_NAMES: Partial<Record<string, string>> = {
  "COM.REC": "Receptive language", "COM.EXP": "Expressive language",
  "COM.FUNC": "Functional communication", "COM.AAC": "AAC / alternative communication",
  "COM.PRAG": "Pragmatic language", "SOC.JA": "Joint attention",
  "SOC.RECIP": "Social reciprocity", "SOC.PEER": "Peer interaction",
  "SOC.IMIT": "Imitation", "SOC.CUES": "Reading social cues",
  "RRB.REP": "Repetitive actions", "RRB.RIGID": "Flexibility",
  "RRB.TRANS": "Handling transitions", "RRB.PLAY": "Play flexibility",
  "RRB.INTEREST": "Restricted interests", "SEN.AUD": "Auditory sensitivity",
  "SEN.TACT": "Tactile sensitivity", "SEN.VIS": "Visual sensitivity",
  "SEN.ORAL": "Oral sensory", "SEN.SEEK": "Sensory seeking",
  "SEN.OVERLOAD": "Sensory overload", "SEN.INTERO": "Interoception",
  "EMO.MELT": "Meltdowns", "EMO.RECOVER": "Recovery from upsets",
  "EMO.TRIG": "Emotional triggers", "EMO.COPING": "Coping skills",
  "EMO.ANX": "Anxiety", "EMO.SAFETY": "Safety concerns",
  "DLY.SLEEP": "Sleep", "DLY.TRANS": "Daily transitions",
  "DLY.SELFCARE": "Self-care", "DLY.HYGIENE": "Hygiene",
  "DLY.FEED": "Feeding", "DLY.ROUTINE": "Daily routines",
  "DLY.SCHOOL": "School functioning",
};

const MAX_PER_SECTION = 10;

// ── Unlock checks ────────────────────────────────────────────────────────────

function checkDomain(domainUnlocks: Unlocks, domainScores: Scores): boolean {
  for (const [key, threshold] of Object.entries(domainUnlocks)) {
    if (key === "_anyDomain") {
      if (Object.values(domainScores).some((s) => s <= threshold)) return true;
    } else if (key === "_any2Domains") {
      if (Object.values(domainScores).filter((s) => s <= threshold).length >= 2) return true;
    } else if (key === "_any3Domains") {
      if (Object.values(domainScores).filter((s) => s <= threshold).length >= 3) return true;
    } else if ((domainScores[key] ?? 101) <= threshold) return true;
  }
  return false;
}

function checkSubdomain(subdomainUnlocks: Unlocks, subScores: Scores): boolean {
  for (const [key, threshold] of Object.entries(subdomainUnlocks)) {
    if (key === "_anySubdomain" || key === "_multipleSubdomains") {
      if (Object.values(subScores).some((s) => s <= threshold)) return true;
    } else if (key === "_any2Subdomains") {
      if (Object.values(subScores).filter((s) => s <= threshold).length >= 2) return true;
    } else if (key === "_any3Subdomains") {
      if (Object.values(subScores).filter((s) => s <= threshold).length >= 3) return true;
    } else if (key === "_anySEN") {
      if (Object.entries(subScores).some(([k, s]) => k.startsWith("SEN.") && s <= threshold)) return true;
    } else if ((subScores[key] ?? 101) <= threshold) return true;
  }
  return false;
}

function canUseSubdomains(subdomainUnlocks: Unlocks, subScores: Scores): boolean {
  const subKeys = Object.keys(subScores);
  if (!subKeys.length) return false;
  for (const key of Object.keys(subdomainUnlocks)) {
    if (AGGREGATE_SUBDOMAIN_KEYS.has(key)) {
      if (key === "_anySEN") { if (subKeys.some((k) => k.startsWith("SEN."))) return true; }
      else return true;
    } else {
      const prefix = key.split(".")[0];
      if (subKeys.some((k) => k.startsWith(prefix + "."))) return true;
    }
  }
  return false;
}

// ── Ranking components ────────────────────────────────────────────────────────

function signalQuality(resource: Resource, subScores: Scores): number {
  const unlocks = resource.subdomainUnlocks;
  if (canUseSubdomains(unlocks, subScores)) {
    for (const key of Object.keys(unlocks)) {
      if (AGGREGATE_SUBDOMAIN_KEYS.has(key)) return 1;
    }
    return 3;
  }
  for (const key of Object.keys(resource.domainUnlocks)) {
    if (key === "_anyDomain" || key === "_any2Domains" || key === "_any3Domains") return 1;
  }
  return 2;
}

function minThreshold(unlocks: Unlocks): number {
  const nums = Object.values(unlocks);
  return nums.length ? Math.min(...nums) : 100;
}

function domainPriority(resource: Resource): number {
  return Math.max(
    100 - minThreshold(resource.domainUnlocks),
    100 - minThreshold(resource.subdomainUnlocks)
  );
}

function ageCompatibility(resourceId: string, childAge?: string): number {
  if (!childAge) return 0;
  const meta = RESOURCE_METADATA[resourceId] ?? {};
  const ageRange = meta.ageRange ?? [];
  if (!ageRange.length) return 1;
  return ageRange.includes(childAge) ? 1 : -1;
}

function diagnosisRelevance(resourceId: string, diagnoses?: string[]): number {
  const meta = RESOURCE_METADATA[resourceId] ?? {};
  const relevant = meta.relevantDiagnoses ?? [];
  if (!relevant.length) return 0;
  if (!diagnoses || !diagnoses.length) return 0;
  return diagnoses.some((d) => relevant.includes(d)) ? 2 : -1;
}

function computeComponents(
  resource: Resource,
  subScores: Scores,
  primaryDomain: Domain | null,
  childAge?: string,
  diagnoses?: string[]
): RankingComponents {
  const isPrimary = primaryDomain !== null && (
    primaryDomain in resource.domainUnlocks ||
    Object.keys(resource.subdomainUnlocks).some((k) => k.startsWith(DOMAIN_ABBREV[primaryDomain] + "."))
  );
  const sq = signalQuality(resource, subScores);
  const sev = domainPriority(resource);
  const age = ageCompatibility(resource.id, childAge);
  const diag = diagnosisRelevance(resource.id, diagnoses);
  const total = (isPrimary ? WEIGHTS.primaryDomain : 0)
    + sq * WEIGHTS.signal
    + sev
    + age * WEIGHTS.age
    + diag * WEIGHTS.diagnosis;
  return { isPrimary, signal_quality: sq, domain_priority: sev, age_compatibility: age, diagnosis_relevance: diag, total_score: total };
}

// ── Provenance string ─────────────────────────────────────────────────────────

const levelText = (score: number) => getSupportLevel(score).label.toLowerCase();

function buildProvenance(
  resource: Resource,
  domainScores: Scores,
  subScores: Scores,
  components: RankingComponents,
  diagnoses?: string[]
): string | null {
  const parts: string[] = [];

  if (components.signal_quality === 3 && Object.keys(subScores).length) {
    for (const [key, threshold] of Object.entries(resource.subdomainUnlocks)) {
      if (!AGGREGATE_SUBDOMAIN_KEYS.has(key) && (subScores[key] ?? 101) <= threshold) {
        parts.push(`${SUBDOMAIN_NAMES[key] ?? key}: ${levelText(subScores[key])} (deep-dive)`);
        break;
      }
    }
    if (!parts.length) {
      const match = Object.entries(subScores).find(([, s]) => s <= 80);
      if (match) parts.push(`${SUBDOMAIN_NAMES[match[0]] ?? match[0]}: ${levelText(match[1])} (deep-dive)`);
    }
  } else if (components.signal_quality >= 2) {
    for (const [key, threshold] of Object.entries(resource.domainUnlocks)) {
      if (!["_anyDomain", "_any2Domains", "_any3Domains"].includes(key) && (domainScores[key] ?? 101) <= threshold) {
        parts.push(`${key}: ${levelText(domainScores[key])}`);
        break;
      }
    }
    if (!parts.length) {
      const match = Object.entries(domainScores).find(([, s]) => s <= 80);
      if (match) parts.push(`${match[0]}: ${levelText(match[1])}`);
    }
  } else {
    parts.push("Multiple support areas");
  }

  if (components.diagnosis_relevance === 2 && diagnoses) {
    const meta = RESOURCE_METADATA[resource.id] ?? {};
    const matched = diagnoses.filter((d) => (meta.relevantDiagnoses ?? []).includes(d));
    if (matched.length) parts.push(`matches ${matched[0]}`);
  }

  if (components.age_compatibility === 1) {
    const meta = RESOURCE_METADATA[resource.id] ?? {};
    if ((meta.ageRange ?? []).length) parts.push("age-appropriate");
  }

  return parts.join(" · ") || null;
}

// ── Public API ────────────────────────────────────────────────────────────────

export function getRecommendations(
  domainScores: Scores,
  subdomainScores?: Scores | null,
  mainConcern?: string | null,
  diagnoses?: string[],
  childAge?: string
): Recommendations {
  const subScores = subdomainScores ?? {};
  const primaryDomain = (mainConcern && CONCERN_TO_DOMAIN[mainConcern]) || null;

  const matched: Recommendation[] = [];
  for (const resource of resourceLibrary) {
    const useSub = canUseSubdomains(resource.subdomainUnlocks, subScores);
    const passes = useSub
      ? checkSubdomain(resource.subdomainUnlocks, subScores)
      : checkDomain(resource.domainUnlocks, domainScores);
    if (!passes) continue;

    const components = computeComponents(resource, subScores, primaryDomain, childAge, diagnoses);
    const reason = buildProvenance(resource, domainScores, subScores, components, diagnoses);
    matched.push({ ...resource, reason, ranking_components: components });
  }

  matched.sort((a, b) => b.ranking_components.total_score - a.ranking_components.total_score);

  return {
    Assessments: matched.filter((r) => r.type === "Assessment").slice(0, MAX_PER_SECTION),
    Professionals: matched.filter((r) => r.type === "Professional").slice(0, MAX_PER_SECTION),
    Interventions: matched.filter((r) => r.type === "Intervention").slice(0, MAX_PER_SECTION),
    "Daily Tools & Techniques": matched.filter((r) => r.type === "Daily Tools & Techniques").slice(0, MAX_PER_SECTION),
  };
}
