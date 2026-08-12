import { QUESTION_TYPES, SCORE_DIRECTIONS } from "../types/questionTypes";
import { SUPPORT_THRESHOLDS } from "../utils/constants";

export function scoreScale(answer, direction) {
  const positiveScores = {
    Never: 0,
    Rarely: 1,
    Sometimes: 2.5,
    Often: 4,
    "Almost always": 5,
  };

  const negativeScores = {
    Never: 5,
    Rarely: 4,
    Sometimes: 2.5,
    Often: 1,
    "Almost always": 0,
  };

  if (direction === SCORE_DIRECTIONS.NEGATIVE) {
    return negativeScores[answer];
  }

  return positiveScores[answer];
}

export function calculateSectionScores(questions, answers) {
  const sections = {};

  questions.forEach((question) => {
    const answer = answers[question.id];
    if (!answer) return;

    let score = null;
    const maxScore = 5;

    if (question.type === QUESTION_TYPES.SCALE) {
      score = scoreScale(answer, question.direction);
    }

    if (question.scoreMap) {
      score = question.scoreMap[answer];
    }

    if (score === null || score === undefined) return;

    if (!sections[question.category]) {
      sections[question.category] = {
        score: 0,
        maxScore: 0,
      };
    }

    sections[question.category].score += score;
    sections[question.category].maxScore += maxScore;
  });

  return Object.fromEntries(
    Object.entries(sections).map(([section, data]) => [
      section,
      Math.round((data.score / data.maxScore) * 100),
    ])
  );
}

export function getSupportLevel(score) {
  if (score >= SUPPORT_THRESHOLDS.LOWER) {
    return {
      label: "Lower support need",
      color: "green",
    };
  }

  if (score >= SUPPORT_THRESHOLDS.MODERATE) {
    return {
      label: "Moderate support need",
      color: "yellow",
    };
  }

  return {
    label: "Higher support need",
    color: "red",
  };
}