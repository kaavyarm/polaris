import { SCALE_OPTIONS } from "../utils/constants";
import { domainAssessmentQuestions } from "../data/domainAssessmentQuestions";
import type { Domain, Scores } from "../types/domain";

const SCALE_VALUE: Partial<Record<string, number>> = Object.fromEntries(SCALE_OPTIONS.map((opt, i) => [opt, i + 1]));

/** Scale answers keyed by the question's position in the deep-dive. */
export type IndexedAnswers = Record<number, string>;

export function calculateSubdomainScores(domain: Domain, answers: IndexedAnswers): Scores {
  const questions = domainAssessmentQuestions[domain] ?? [];
  const totals: Record<string, { points: number; max: number }> = {};

  questions.forEach((q, i) => {
    const raw = answers[i];
    if (raw === undefined || raw === null) return;
    const val = SCALE_VALUE[raw] ?? 3;
    const contribution = q.direction === "positive" ? val : 6 - val;

    Object.entries(q.subdomainWeights).forEach(([sub, weight]) => {
      if (!totals[sub]) totals[sub] = { points: 0, max: 0 };
      totals[sub].points += contribution * weight;
      totals[sub].max += 5 * weight;
    });
  });

  return Object.fromEntries(
    Object.entries(totals).map(([k, v]) => [k, Math.round((v.points / v.max) * 100)])
  );
}
