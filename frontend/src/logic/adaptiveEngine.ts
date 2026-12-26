import { adaptiveQuestionBank } from "../data/adaptiveQuestionBank";
import { MAX_ADAPTIVE_QUESTIONS } from "../utils/constants";
import type { Scores } from "../types/domain";
import { asList, type AdaptiveQuestion, type Answers, type Question } from "../types/questionTypes";

export function buildAdaptiveQuestions(universalAnswers: Answers, universalScores: Scores): Question[] {
  const selectedQuestions: AdaptiveQuestion[] = [];

  const childAge = universalAnswers.child_age;
  if (childAge) {
    selectedQuestions.push(
      ...adaptiveQuestionBank
        .filter((question) => question.trigger === `age:${childAge}`)
        .slice(0, 2)
    );
  }

  const diagnoses = asList(universalAnswers.diagnoses);
  diagnoses.forEach((diagnosis) => {
    selectedQuestions.push(
      ...adaptiveQuestionBank
        .filter((question) => question.trigger === `diagnosis:${diagnosis}`)
        .slice(0, 2)
    );
  });

  const lowSections = Object.entries(universalScores)
    .filter(([, score]) => score < 80)
    .sort((a, b) => a[1] - b[1])
    .map(([section]) => section);

  lowSections.forEach((section, index) => {
    const questionCount = index === 0 ? 3 : 2;

    selectedQuestions.push(
      ...adaptiveQuestionBank
        .filter((question) => question.trigger === `section:${section}`)
        .slice(0, questionCount)
    );
  });

  const concernToSectionMap: Partial<Record<string, string>> = {
  Communication: "Communication",
  "Social interaction": "Social Interaction",
  "Behavior or meltdowns": "Emotional Regulation",
  "Sensory difficulties": "Sensory Processing",
  Sleep: "Daily Function",
  Eating: "Daily Function",
  "School or learning": "Daily Function",
  "Daily routines": "Daily Function",
  "Attention or hyperactivity": "Attention / ADHD Traits",
};

const concernSection = concernToSectionMap[String(universalAnswers.main_concern)];

if (concernSection && !lowSections.includes(concernSection)) {
  lowSections.unshift(concernSection);
}

  const uniqueQuestions: Question[] = [];
  const seen = new Set<string>();

  selectedQuestions.forEach((question, index) => {
    const uniqueKey = `${question.trigger}-${question.text}`;

    if (!seen.has(uniqueKey)) {
      seen.add(uniqueKey);

      uniqueQuestions.push({
        ...question,
        id: `adaptive_${index}_${question.text
          .toLowerCase()
          .replaceAll(" ", "_")
          .replaceAll("?", "")
          .slice(0, 40)}`,
      });
    }
  });

  return uniqueQuestions.slice(0, MAX_ADAPTIVE_QUESTIONS);
}
