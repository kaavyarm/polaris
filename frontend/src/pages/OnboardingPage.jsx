import ProgressBar from "../components/ProgressBar";
import QuestionScreen from "../components/QuestionScreen";

function OnboardingPage({ assessment }) {
  return (
    <main className="app">
      <section className="shell">
        <ProgressBar progress={assessment.progress} />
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
      </section>
    </main>
  );
}

export default OnboardingPage;
