/** Request and response shapes. Keep in step with backend/app/schemas. */

export interface TokenResponse {
  access_token: string;
  refresh_token: string;
}

export interface MagicLinkResponse {
  /** Only returned in development, when no email provider is configured. */
  _dev_token?: string | null;
}

export interface DomainScore {
  domain: string;
  score: number;
}

export interface Child {
  id: string;
  name: string;
  date_of_birth: string | null;
  created_at: string;
  latest_assessment_completed_at: string | null;
  domain_scores: DomainScore[];
}

export interface AssessmentResult {
  id: string;
  child_id: string;
  phase: string;
  algorithm_version: string;
  started_at: string;
  completed_at: string | null;
  domain_scores: DomainScore[];
  subdomain_scores: { subdomain_code: string; score: number }[];
}

export interface QuestionResponse {
  question_id: string;
  answer: string | string[];
}

export interface TaskAccepted {
  task_id: string;
  status: string;
  message: string;
}

export interface TaskStatus {
  task_id: string;
  assessment_id: string | null;
  status: string;
  created_at: string;
  error: string | null;
}

export type InteractionState = "viewed" | "saved" | "tried" | "helpful" | "dismissed";
export type Interactions = Partial<Record<string, InteractionState>>;

export interface ResourceInteraction {
  resource_id: string;
  state: InteractionState;
  snapshot_id: string | null;
  updated_at: string;
}

export type Valence = "positive" | "negative" | "neutral";
export type EntryType = "behavior" | "observation" | "therapy_session" | "milestone";

export interface JournalDetails {
  context_location?: string;
  therapy_type?: string;
  therapy_hours?: number;
  summary?: string;
  what_helped?: string;
}

export interface NewJournalEntry {
  domain_tag: string;
  intensity: number;
  valence: Valence | null;
  entry_type: EntryType | null;
  free_text: string | null;
  structured_fields: JournalDetails | null;
}

export interface JournalEntry extends NewJournalEntry {
  id: string;
  occurred_at: string;
  created_at: string;
}

export interface JournalSuggestion {
  domain_tag: string;
  intensity: number;
  summary: string;
}

export interface Pattern {
  domain_tag: string;
  entry_count: number;
  avg_intensity: number;
}

export type TrendDirection = "improving" | "declining" | "stable" | "new";

export interface DomainTrend {
  current: number;
  previous: number | null;
  direction: TrendDirection;
}

export interface OutcomeRate {
  helpful: number;
  tried: number;
  rate: number | null;
}

export interface ReassessmentPrompt {
  type: "full" | "domain";
  domain: string | null;
  days_since: number | null;
  reason: string;
}

export interface ProgressSnapshot {
  id: string;
  assessment_id: string | null;
  snapshot_date: string;
  domain_scores: Record<string, number>;
  subdomain_scores: Record<string, number>;
}

export interface Dashboard {
  trajectory: ProgressSnapshot[];
  domain_trends: Record<string, DomainTrend>;
  outcome_rates: Record<string, OutcomeRate>;
  reassessment_prompts: ReassessmentPrompt[];
  active_patterns: Pattern[];
  days_since_last_assessment: number | null;
}
