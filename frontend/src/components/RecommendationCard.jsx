import InteractionButtons from "./InteractionButtons";

function RecommendationCard({ resource, onClick, interaction, onInteract }) {
  return (
    <div className={`recommendationCard${interaction === "dismissed" ? " recommendationCard--dismissed" : ""}`}>
      <button className="recommendationCard__main" onClick={() => onClick(resource)}>
        <span className="recommendationCard__title">{resource.title}</span>
        {resource.reason && (
          <span className="recommendationCard__reason">{resource.reason}</span>
        )}
      </button>
      <InteractionButtons
        resourceId={resource.id}
        currentState={interaction}
        onInteract={onInteract}
      />
    </div>
  );
}

export default RecommendationCard;
