import { DOMAIN_COLORS } from "../data/domainColors";
import InteractionButtons from "./InteractionButtons";

function primaryDomain(resource) {
  const keys = Object.keys(resource.domainUnlocks || {}).filter(
    (k) => !k.startsWith("_")
  );
  return keys[0] || null;
}

function DomainPill({ domain }) {
  if (!domain) return null;
  const colors = DOMAIN_COLORS[domain] || DOMAIN_COLORS["Other"];
  return (
    <span
      className="resourceCard__domainPill"
      style={{ background: colors.bg, color: colors.text, borderColor: colors.border }}
    >
      {domain}
    </span>
  );
}

function RecommendationCard({ resource, onClick, interaction, onInteract }) {
  const domain = primaryDomain(resource);
  const isDismissed = interaction === "dismissed";

  return (
    <div className={`recommendationCard${isDismissed ? " recommendationCard--dismissed" : ""}`}>
      <button className="recommendationCard__main" onClick={() => onClick(resource)}>
        <div className="recommendationCard__top">
          <DomainPill domain={domain} />
        </div>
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
