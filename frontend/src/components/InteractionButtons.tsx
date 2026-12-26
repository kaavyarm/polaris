import type { InteractionState } from "../types/api";

export type OnInteract = (resourceId: string, state: InteractionState) => void;

const ACTIONS: { state: InteractionState; label: string }[] = [
  { state: "saved", label: "Save" },
  { state: "helpful", label: "Helped!" },
  { state: "dismissed", label: "Not for us" },
];

interface InteractionButtonsProps {
  resourceId: string;
  currentState?: InteractionState;
  onInteract: OnInteract;
}

function InteractionButtons({ resourceId, currentState, onInteract }: InteractionButtonsProps) {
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
