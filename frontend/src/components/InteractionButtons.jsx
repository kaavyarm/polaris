const ACTIONS = [
  { state: "saved", label: "Save" },
  { state: "helpful", label: "Helped!" },
  { state: "dismissed", label: "Not for us" },
];

function InteractionButtons({ resourceId, currentState, onInteract }) {
  return (
    <div
      className="interactionButtons"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {ACTIONS.map(({ state, label }) => (
        <button
          key={state}
          className={`interactionBtn interactionBtn--${state}${currentState === state ? " interactionBtn--active" : ""}`}
          onClick={() => onInteract(resourceId, state)}
          aria-pressed={currentState === state}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export default InteractionButtons;
