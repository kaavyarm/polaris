import type { ReassessmentPrompt } from "../types/api";

interface ReassessmentPromptCardProps {
  prompt: ReassessmentPrompt;
  onStartAssessment?: () => void;
}

export default function ReassessmentPromptCard({ prompt, onStartAssessment }: ReassessmentPromptCardProps) {
  const isFull = prompt.type === "full";
  return (
    <div className={`reassessmentCard reassessmentCard--${prompt.type}`}>
      <div className="reassessmentCard__icon">{isFull ? "📋" : "🔍"}</div>
      <div className="reassessmentCard__body">
        <p className="reassessmentCard__reason">{prompt.reason}</p>
        {prompt.domain && (
          <p className="reassessmentCard__domain">Focus area: {prompt.domain}</p>
        )}
      </div>
      {onStartAssessment && (
        <button className="reassessmentCard__cta" onClick={onStartAssessment}>
          {isFull ? "Start assessment" : `Assess ${prompt.domain ?? "domain"}`}
        </button>
      )}
    </div>
  );
}
