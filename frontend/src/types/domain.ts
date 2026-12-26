export type Domain =
  | "Communication"
  | "Social Interaction"
  | "Repetitive Behaviors"
  | "Sensory Processing"
  | "Emotional Regulation"
  | "Daily Function";

/** Percentages (0–100) keyed by domain name or subdomain code. */
export type Scores = Record<string, number>;

export type ResourceType =
  | "Assessment"
  | "Professional"
  | "Intervention"
  | "Daily Tools & Techniques";

/** Score at or below which a resource is suggested, keyed by area or a special "_any…" key. */
export type Unlocks = Record<string, number>;

export interface Resource {
  id: string;
  type: ResourceType;
  title: string;
  domainUnlocks: Unlocks;
  subdomainUnlocks: Unlocks;
}

export interface RankingComponents {
  isPrimary: boolean;
  signal_quality: number;
  domain_priority: number;
  age_compatibility: number;
  diagnosis_relevance: number;
  total_score: number;
}

export interface Recommendation extends Resource {
  reason: string | null;
  ranking_components: RankingComponents;
}

export type RecommendationSectionName =
  | "Assessments"
  | "Professionals"
  | "Interventions"
  | "Daily Tools & Techniques";

export type Recommendations = Record<RecommendationSectionName, Recommendation[]>;
