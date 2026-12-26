import { useState } from "react";
import ConsentScreen from "../components/ConsentScreen";
import ProgressBar from "../components/ProgressBar";
import QuestionScreen from "../components/QuestionScreen";
import { hasConsent } from "../consent";
import type { Assessment } from "../hooks/useAssessment";

function WelcomeScreen({ onStart, onSignIn }: { onStart: () => void; onSignIn: () => void }) {
  return (
    <div className="welcomeScreen">
      <div className="welcomeScreen__icon">🌟</div>
      <h1 className="welcomeScreen__title">Let's build your child's support plan</h1>
      <p className="welcomeScreen__subtitle">
        Answer a few questions about your child and we'll create a personalised plan
        with resources matched to your family's situation.
      </p>
      <div className="welcomeScreen__bullets">
        <div className="welcomeScreen__bullet">
          <span className="welcomeScreen__bulletDot" />
          <span>Takes about 8 minutes · 20 questions</span>
        </div>
        <div className="welcomeScreen__bullet">
          <span className="welcomeScreen__bulletDot" />
          <span>No diagnosis required — come as you are</span>
        </div>
        <div className="welcomeScreen__bullet">
          <span className="welcomeScreen__bulletDot" />
          <span>Your answers stay in this browser unless you sign in</span>
        </div>
      </div>
      <button className="primaryButton welcomeScreen__cta" onClick={onStart}>
        Get started
      </button>
      {onSignIn && (
        <p className="welcomeScreen__signIn">
          Already have a plan?{" "}
          <button type="button" onClick={onSignIn}>Sign in</button>
        </p>
      )}
    </div>
  );
}

function MilestoneBanner({ pct }: { pct: number }) {
  if (pct < 48 || pct > 58) return null;
  return (
    <div className="milestoneBanner">
      <span className="milestoneBanner__icon">🎉</span>
      <span>You're halfway — great job! Keep going.</span>
    </div>
  );
}

interface OnboardingPageProps {
  assessment: Assessment;
  onNavigateAuth: () => void;
}

function OnboardingPage({ assessment, onNavigateAuth }: OnboardingPageProps) {
  const [started, setStarted] = useState(() => assessment.currentIndex > 0);
  const [consented, setConsented] = useState(hasConsent);

  if (!started) {
    return (
      <main className="app">
        <section className="shell">
          <WelcomeScreen onStart={() => setStarted(true)} onSignIn={onNavigateAuth} />
        </section>
      </main>
    );
  }

  if (!consented) {
    return (
      <main className="app">
        <section className="shell">
          <ConsentScreen onAgree={() => setConsented(true)} onBack={() => setStarted(false)} />
        </section>
      </main>
    );
  }

  const pct = assessment.progress;

  return (
    <main className="app">
      <section className="shell">
        <ProgressBar progress={assessment.progress} />
        <MilestoneBanner pct={pct} />
        <div className="questionWrap" key={assessment.currentIndex}>
          <QuestionScreen
            phase={assessment.phase}
            currentQuestion={assessment.currentQuestion}
            currentIndex={assessment.currentIndex}
            totalQuestions={assessment.questions.length}
            selectedOptions={assessment.selectedOptions}
            otherText={assessment.otherText}
            setOtherText={assessment.setOtherText}
            saveAnswer={assessment.saveAnswer}
            toggleOption={assessment.toggleOption}
            saveMultiAnswer={assessment.saveMultiAnswer}
            QUESTION_TYPES={assessment.QUESTION_TYPES}
            SCALE_OPTIONS={assessment.SCALE_OPTIONS}
            ASSESSMENT_PHASES={assessment.ASSESSMENT_PHASES}
          />
        </div>
      </section>
    </main>
  );
}

export default OnboardingPage;
