import { getSupportLevel } from "../logic/scoringEngine";
import type { Domain } from "../types/domain";

interface DomainAssessmentCardProps {
  domain: Domain;
  score: number;
  isCompleted: boolean;
  onStart: (domain: Domain) => void;
}

function DomainAssessmentCard({ domain, score, isCompleted, onStart }: DomainAssessmentCardProps) {
  const support = getSupportLevel(score);

  return (
    <div className={`domainAssessmentCard ${support.color}`}>
      <div className="domainAssessmentCard__header">
        <span className="domainAssessmentCard__domain">{domain}</span>
      </div>
      <p className="domainAssessmentCard__level">{support.label}</p>
      <button className="domainAssessmentCard__btn" onClick={() => onStart(domain)}>
        {isCompleted ? "Redo assessment" : "Deep dive"}
      </button>
    </div>
  );
}

export default DomainAssessmentCard;
