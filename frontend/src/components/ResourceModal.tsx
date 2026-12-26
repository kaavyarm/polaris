import { useEffect } from "react";
import { getLocalHelp, getResourceLinks } from "../data/resourceLinks";
import { resourceDescriptions } from "../data/resourceDescriptions";
import type { Recommendation, ResourceType } from "../types/domain";

const TYPE_COLORS: Record<ResourceType, { bg: string; color: string; border: string }> = {
  Assessment: { bg: "#eff6ff", color: "#2563eb", border: "#bfdbfe" },
  Professional: { bg: "#f0fdf4", color: "#15803d", border: "#86efac" },
  Intervention: { bg: "#fefce8", color: "#854d0e", border: "#fde68a" },
  "Daily Tools & Techniques": { bg: "#fdf4ff", color: "#7e22ce", border: "#e9d5ff" },
};

interface ResourceModalProps {
  resource: Recommendation;
  onClose: () => void;
}

function ResourceModal({ resource, onClose }: ResourceModalProps) {
  const links = getResourceLinks(resource);
  const localHelp = getLocalHelp(resource);
  const meta = resourceDescriptions[resource.id];

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const typeStyle = TYPE_COLORS[resource.type];

  return (
    <div className="modalOverlay" onClick={onClose}>
      <div className="modal" role="dialog" aria-modal="true" aria-labelledby="modal-title" onClick={(e) => e.stopPropagation()}>
        <button className="modal__close" onClick={onClose} aria-label="Close">
          ✕
        </button>

        <div
          className="modal__type"
          style={{
            background: typeStyle.bg,
            color: typeStyle.color,
            border: `1px solid ${typeStyle.border}`,
          }}
        >
          {resource.type}
        </div>

        <h2 id="modal-title" className="modal__title">{resource.title}</h2>

        {resource.reason && (
          <p className="modal__reason">
            <span className="modal__reasonLabel">Recommended because: </span>
            {resource.reason}
          </p>
        )}

        {meta?.description && (
          <div className="modal__section">
            <h3 className="modal__sectionLabel">What it is</h3>
            <p>{meta.description}</p>
          </div>
        )}

        {meta?.benefit && (
          <div className="modal__section">
            <h3 className="modal__sectionLabel">How it helps</h3>
            <p>{meta.benefit}</p>
          </div>
        )}

        {localHelp && (
          <div className="modal__section">
            <h3 className="modal__sectionLabel">How to find local help</h3>
            <ol className="modal__steps">
              {localHelp.map((step) => <li key={step}>{step}</li>)}
            </ol>
          </div>
        )}

        <div className="modal__section">
          <h3 className="modal__sectionLabel">Trusted places to start</h3>
          <ul className="modal__links">
            {links.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  {link.label}<span className="visuallyHidden"> (opens in a new tab)</span>
                </a>
                <span className="modal__linkSource">{link.source}</span>
              </li>
            ))}
          </ul>
          <p className="modal__linkNote">Links and services are for families in the United States.</p>
        </div>
      </div>
    </div>
  );
}

export default ResourceModal;
