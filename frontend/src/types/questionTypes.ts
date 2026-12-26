export const QUESTION_TYPES = {
  SCALE: "scale",
  CHOICE: "choice",
  MULTI: "multi",
} as const;

export const SCORE_DIRECTIONS = {
  POSITIVE: "positive",
  NEGATIVE: "negative",
} as const;

export const ASSESSMENT_PHASES = {
  UNIVERSAL: "universal",
  ADAPTIVE: "adaptive",
  COMPLETE: "complete",
} as const;

export type ScoreDirection = (typeof SCORE_DIRECTIONS)[keyof typeof SCORE_DIRECTIONS];
export type AssessmentPhase = (typeof ASSESSMENT_PHASES)[keyof typeof ASSESSMENT_PHASES];

interface QuestionBase {
  id: string;
  category: string;
  text: string;
  helper?: string;
  /** Points (0–5) for each option, when a non-scale answer counts towards a score. */
  scoreMap?: Record<string, number>;
}

export interface ScaleQuestion extends QuestionBase {
  type: typeof QUESTION_TYPES.SCALE;
  direction: ScoreDirection;
}

export interface OptionsQuestion extends QuestionBase {
  type: typeof QUESTION_TYPES.CHOICE | typeof QUESTION_TYPES.MULTI;
  options: string[];
}

export type Question = ScaleQuestion | OptionsQuestion;

/** A follow-up question; its id is assigned when it is selected. */
export type AdaptiveQuestion = (Omit<ScaleQuestion, "id"> | Omit<OptionsQuestion, "id">) & {
  trigger: string;
};

export type Answer = string | string[];
export type Answers = Partial<Record<string, Answer>>;

/** Multi-select answers are lists; everything else is a single string. */
export function asList(answer: Answer | undefined): string[] {
  if (!answer) return [];
  return Array.isArray(answer) ? answer : [answer];
}

export function asText(answer: Answer | undefined): string | undefined {
  return typeof answer === "string" ? answer : undefined;
}

export interface DomainQuestion {
  id: string;
  text: string;
  direction: ScoreDirection;
  subdomainWeights: Record<string, number>;
}
