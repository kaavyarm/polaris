import { adaptiveQuestionBank } from "../data/adaptiveQuestionBank";
import { MAX_ADAPTIVE_QUESTIONS } from "../utils/constants";

export function buildAdaptiveQuestions(universalAnswers, universalScores) {
  const selectedQuestions = [];

  const childAge = universalAnswers.child_age;
  if (childAge) {
    selectedQuestions.push(
      ...adaptiveQuestionBank
        .filter((question) => question.trigger === `age:${childAge}`)
        .slice(0, 2)
    );
  }

  const diagnoses = universalAnswers.diagnoses || [];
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

  const concernToSectionMap = {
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

const concernSection = concernToSectionMap[universalAnswers.main_concern];

if (concernSection && !lowSections.includes(concernSection)) {
  lowSections.unshift(concernSection);
}

  const uniqueQuestions = [];
  const seen = new Set();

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