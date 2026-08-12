import { SCALE_OPTIONS } from "../utils/constants";
import { domainAssessmentQuestions } from "../data/domainAssessmentQuestions";

const SCALE_VALUE = Object.fromEntries(SCALE_OPTIONS.map((opt, i) => [opt, i + 1]));

export function calculateSubdomainScores(domain, answers) {
  const questions = domainAssessmentQuestions[domain] ?? [];
  const totals = {};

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
