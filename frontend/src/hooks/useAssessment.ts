import { useEffect, useMemo, useState } from "react";
import { universalQuestions } from "../data/universalQuestions";
import {
  ASSESSMENT_PHASES,
  QUESTION_TYPES,
  type Answer,
  type Answers,
  type AssessmentPhase,
  type Question,
} from "../types/questionTypes";
import { SCALE_OPTIONS } from "../utils/constants";
import { buildAdaptiveQuestions } from "../logic/adaptiveEngine";
import { calculateSectionScores } from "../logic/scoringEngine";

const STORAGE_KEYS = {
  phase: "polaris_phase",
  currentIndex: "polaris_currentIndex",
  universalAnswers: "polaris_universalAnswers",
  adaptiveAnswers: "polaris_adaptiveAnswers",
};

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw !== null ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export type Assessment = ReturnType<typeof useAssessment>;

export function useAssessment() {
  const [phase, setPhase] = useState<AssessmentPhase>(() =>
    readStorage<AssessmentPhase>(STORAGE_KEYS.phase, ASSESSMENT_PHASES.UNIVERSAL)
  );
  const [currentIndex, setCurrentIndex] = useState(() =>
    readStorage(STORAGE_KEYS.currentIndex, 0)
  );
  const [universalAnswers, setUniversalAnswers] = useState<Answers>(() =>
    readStorage(STORAGE_KEYS.universalAnswers, {})
  );
  const [adaptiveAnswers, setAdaptiveAnswers] = useState<Answers>(() =>
    readStorage(STORAGE_KEYS.adaptiveAnswers, {})
  );
  const [selectedOptions, setSelectedOptions] = useState<string[]>([]);
  const [otherText, setOtherText] = useState("");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.phase, JSON.stringify(phase));
  }, [phase]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.currentIndex, JSON.stringify(currentIndex));
  }, [currentIndex]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.universalAnswers, JSON.stringify(universalAnswers));
  }, [universalAnswers]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.adaptiveAnswers, JSON.stringify(adaptiveAnswers));
  }, [adaptiveAnswers]);

  const universalScores = useMemo(
    () => calculateSectionScores(universalQuestions, universalAnswers),
    [universalAnswers]
  );

  const adaptiveQuestions = useMemo(
    () => buildAdaptiveQuestions(universalAnswers, universalScores),
    [universalAnswers, universalScores]
  );

  const questions =
    phase === ASSESSMENT_PHASES.UNIVERSAL
      ? universalQuestions
      : adaptiveQuestions;

  const currentQuestion: Question | undefined = questions[currentIndex];

  const allQuestions = [...universalQuestions, ...adaptiveQuestions];
  const allAnswers = { ...universalAnswers, ...adaptiveAnswers };

  const finalScores = calculateSectionScores(allQuestions, allAnswers);

  const isComplete =
    phase === ASSESSMENT_PHASES.ADAPTIVE &&
    currentIndex >= adaptiveQuestions.length;

  const progress = Math.round(
    (currentIndex / Math.max(questions.length, 1)) * 100
  );

  function resetTemporaryState() {
    setSelectedOptions([]);
    setOtherText("");
  }

  function saveAnswer(value: Answer) {
    if (!currentQuestion) return;

    if (phase === ASSESSMENT_PHASES.UNIVERSAL) {
      const nextAnswers = {
        ...universalAnswers,
        [currentQuestion.id]: value,
      };

      setUniversalAnswers(nextAnswers);

      if (currentIndex + 1 >= universalQuestions.length) {
        setPhase(ASSESSMENT_PHASES.ADAPTIVE);
        setCurrentIndex(0);
      } else {
        setCurrentIndex(currentIndex + 1);
      }
    } else {
      setAdaptiveAnswers({
        ...adaptiveAnswers,
        [currentQuestion.id]: value,
      });

      setCurrentIndex(currentIndex + 1);
    }

    resetTemporaryState();
  }

  function toggleOption(option: string) {
    setSelectedOptions((previousOptions) =>
      previousOptions.includes(option)
        ? previousOptions.filter((item) => item !== option)
        : [...previousOptions, option]
    );
  }

  function saveMultiAnswer() {
    const finalAnswer = [...selectedOptions];

    if (otherText.trim()) {
      finalAnswer.push(otherText.trim());
    }

    saveAnswer(finalAnswer);
  }

  function restart() {
    Object.values(STORAGE_KEYS).forEach((key) => localStorage.removeItem(key));
    setPhase(ASSESSMENT_PHASES.UNIVERSAL);
    setCurrentIndex(0);
    setUniversalAnswers({});
    setAdaptiveAnswers({});
    resetTemporaryState();
  }

  return {
    phase,
    questions,
    currentQuestion,
    currentIndex,
    progress,
    isComplete,
    finalScores,
    universalAnswers,
    selectedOptions,
    otherText,
    setOtherText,
    saveAnswer,
    toggleOption,
    saveMultiAnswer,
    restart,
    SCALE_OPTIONS,
    QUESTION_TYPES,
    ASSESSMENT_PHASES,
  };
}
