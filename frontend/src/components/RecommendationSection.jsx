import RecommendationCard from "./RecommendationCard";

function RecommendationSection({ type, resources, onResourceClick, interactions, onInteract }) {
  if (!resources || resources.length === 0) return null;

  return (
    <div className="recommendationSection">
      <h3 className="recommendationSection__title">{type}</h3>
      <div className="recommendationSection__list">
        {resources.map((resource) => (
          <RecommendationCard
            key={resource.id}
            resource={resource}
            onClick={onResourceClick}
            interaction={interactions?.[resource.id]}
            onInteract={onInteract}
          />
        ))}
      </div>
    </div>
  );
}

export default RecommendationSection;
