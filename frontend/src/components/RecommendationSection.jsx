import { useState } from "react";
import RecommendationCard from "./RecommendationCard";

const DEFAULT_VISIBLE = 3;

function RecommendationSection({ config, resources, onResourceClick, interactions, onInteract }) {
  const [expanded, setExpanded] = useState(false);

  if (!resources || resources.length === 0) return null;

  const visible = expanded ? resources : resources.slice(0, DEFAULT_VISIBLE);
  const hiddenCount = resources.length - DEFAULT_VISIBLE;

  return (
    <div className="recommendationSection">
      <div className="recommendationSection__header">
        <div className="recommendationSection__titleGroup">
          <span className="recommendationSection__emoji">{config.emoji}</span>
          <div>
            <h3 className="recommendationSection__title">{config.label}</h3>
            <p className="recommendationSection__subtitle">{config.subtitle}</p>
          </div>
        </div>
        <span className="recommendationSection__count">{resources.length}</span>
      </div>

      <div className="recommendationSection__list">
        {visible.map((resource) => (
          <RecommendationCard
            key={resource.id}
            resource={resource}
            onClick={onResourceClick}
            interaction={interactions?.[resource.id]}
            onInteract={onInteract}
          />
        ))}
      </div>

      {hiddenCount > 0 && (
        <button
          className="recommendationSection__toggle"
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? "Show less ↑" : `See ${hiddenCount} more ↓`}
        </button>
      )}
    </div>
  );
}

export default RecommendationSection;
