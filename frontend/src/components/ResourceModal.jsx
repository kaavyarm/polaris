import { useEffect } from "react";
import { resourceDescriptions } from "../data/resourceDescriptions";

const TYPE_COLORS = {
  Assessment: { bg: "#eff6ff", color: "#2563eb", border: "#bfdbfe" },
  Professional: { bg: "#f0fdf4", color: "#15803d", border: "#86efac" },
  Intervention: { bg: "#fefce8", color: "#854d0e", border: "#fde68a" },
  "Daily Tools & Techniques": { bg: "#fdf4ff", color: "#7e22ce", border: "#e9d5ff" },
};

function ResourceModal({ resource, onClose }) {
  const meta = resourceDescriptions[resource.id] ?? {};

  useEffect(() => {
    function handleKey(e) {
      if (e.key === "Escape") onClose();
    }
    document.addEventListener("keydown", handleKey);
    return () => document.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const typeStyle = TYPE_COLORS[resource.type] ?? TYPE_COLORS.Assessment;

  return (
    <div className="modalOverlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()}>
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

        <h2 className="modal__title">{resource.title}</h2>

        {resource.reason && (
          <p className="modal__reason">
            <span className="modal__reasonLabel">Recommended because: </span>
            {resource.reason}
          </p>
        )}

        {meta.description && (
          <div className="modal__section">
            <h3 className="modal__sectionLabel">What it is</h3>
            <p>{meta.description}</p>
          </div>
        )}

        {meta.benefit && (
          <div className="modal__section">
            <h3 className="modal__sectionLabel">How it helps</h3>
            <p>{meta.benefit}</p>
          </div>
        )}
      </div>
    </div>
  );
}

export default ResourceModal;
