import type { Assessment } from "../hooks/useAssessment";

type QuestionScreenProps = Pick<
  Assessment,
  | "phase"
  | "currentQuestion"
  | "currentIndex"
  | "selectedOptions"
  | "otherText"
  | "setOtherText"
  | "saveAnswer"
  | "toggleOption"
  | "saveMultiAnswer"
  | "QUESTION_TYPES"
  | "SCALE_OPTIONS"
  | "ASSESSMENT_PHASES"
> & { totalQuestions: number };

function QuestionScreen({
  phase,
  currentQuestion,
  currentIndex,
  totalQuestions,
  selectedOptions,
  otherText,
  setOtherText,
  saveAnswer,
  toggleOption,
  saveMultiAnswer,
  QUESTION_TYPES,
  SCALE_OPTIONS,
  ASSESSMENT_PHASES,
}: QuestionScreenProps) {
  return (
    <>
      <div className="topBar">
        <div>
          <p className="eyebrow">
            {phase === ASSESSMENT_PHASES.UNIVERSAL
              ? "Universal assessment"
              : "Adaptive follow-up"}
          </p>
          <p className="category">{currentQuestion?.category}</p>
        </div>

        <p className="questionCount">
          {currentIndex + 1} / {totalQuestions}
        </p>
      </div>

      <h1>{currentQuestion?.text}</h1>

      {currentQuestion?.helper && <p className="helper">{currentQuestion.helper}</p>}

      {currentQuestion?.type === QUESTION_TYPES.CHOICE && (
        <div className="optionsGrid">
          {currentQuestion.options.map((option) => (
            <button
              className="optionButton"
              key={option}
              onClick={() => saveAnswer(option)}
            >
              {option}
            </button>
          ))}
        </div>
      )}

      {currentQuestion?.type === QUESTION_TYPES.SCALE && (
        <div className="scaleGrid">
          {SCALE_OPTIONS.map((option) => (
            <button
              className="optionButton"
              key={option}
              onClick={() => saveAnswer(option)}
            >
              {option}
            </button>
          ))}
        </div>
      )}

      {currentQuestion?.type === QUESTION_TYPES.MULTI && (
        <>
          <div className="optionsGrid">
            {currentQuestion.options.map((option) => (
              <button
                key={option}
                className={
                  selectedOptions.includes(option)
                    ? "optionButton selected"
                    : "optionButton"
                }
                onClick={() => toggleOption(option)}
              >
                {option}
              </button>
            ))}
          </div>

          <input
            className="otherInput"
            value={otherText}
            onChange={(event) => setOtherText(event.target.value)}
            placeholder="Add another..."
          />

          <button
            className="primaryButton"
            disabled={selectedOptions.length === 0 && !otherText.trim()}
            onClick={saveMultiAnswer}
          >
            Continue
          </button>
        </>
      )}
    </>
  );
}

export default QuestionScreen;
