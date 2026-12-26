import { useState } from "react";
import { domainAssessmentQuestions } from "../data/domainAssessmentQuestions";
import { calculateSubdomainScores, type IndexedAnswers } from "../logic/domainAssessmentEngine";
import ProgressBar from "../components/ProgressBar";
import { SCALE_OPTIONS } from "../utils/constants";
import type { Domain, Scores } from "../types/domain";
import type { DomainQuestion } from "../types/questionTypes";

interface DomainAssessmentPageProps {
  domain: Domain;
  onComplete: (scores: Scores, answers: IndexedAnswers) => void;
  onBack: () => void;
}

function DomainAssessmentPage({ domain, onComplete, onBack }: DomainAssessmentPageProps) {
  const questions = domainAssessmentQuestions[domain] ?? [];
  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<IndexedAnswers>({});

  const currentQuestion: DomainQuestion | undefined = questions[currentIndex];
  const progress = Math.round((currentIndex / Math.max(questions.length, 1)) * 100);

  function handleAnswer(value: string) {
    const nextAnswers = { ...answers, [currentIndex]: value };
    setAnswers(nextAnswers);

    if (currentIndex + 1 >= questions.length) {
      onComplete(calculateSubdomainScores(domain, nextAnswers), nextAnswers);
    } else {
      setCurrentIndex(currentIndex + 1);
    }
  }

  if (!currentQuestion) return null;

  return (
    <main className="app">
      <section className="shell">
        <ProgressBar progress={progress} />
        <div className="topBar">
          <div>
            <p className="eyebrow">{domain}</p>
            <p className="category">Deep assessment</p>
          </div>
          <p className="questionCount">{currentIndex + 1} / {questions.length}</p>
        </div>
        <h1>{currentQuestion.text}</h1>
        <div className="scaleGrid">
          {SCALE_OPTIONS.map((option) => (
            <button key={option} className="optionButton" onClick={() => handleAnswer(option)}>
              {option}
            </button>
          ))}
        </div>
        <button className="backBtn" onClick={onBack}>
          ← Back to recommendations
        </button>
      </section>
    </main>
  );
}

export default DomainAssessmentPage;
