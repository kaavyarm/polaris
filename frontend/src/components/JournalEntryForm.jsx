import { useState } from "react";

const DOMAINS = [
  "Communication",
  "Social Interaction",
  "Repetitive Behaviors",
  "Sensory Processing",
  "Emotional Regulation",
  "Daily Function",
];

const INTENSITY_LABELS = {
  1: "Mild",
  2: "Moderate",
  3: "Noticeable",
  4: "Significant",
  5: "Severe",
};

function JournalEntryForm({ onSubmit }) {
  const [domain, setDomain] = useState("");
  const [intensity, setIntensity] = useState(3);
  const [text, setText] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!domain) return;
    setSubmitting(true);
    await onSubmit({ domain_tag: domain, intensity, free_text: text || null });
    setText("");
    setDomain("");
    setIntensity(3);
    setSubmitting(false);
  }

  return (
    <form className="journalForm" onSubmit={handleSubmit}>
      <h3 className="journalForm__title">Log an observation</h3>

      <div className="journalForm__field">
        <label className="journalForm__label">Domain</label>
        <div className="journalForm__domainGrid">
          {DOMAINS.map((d) => (
            <button
              key={d}
              type="button"
              className={`journalForm__domainBtn${domain === d ? " journalForm__domainBtn--active" : ""}`}
              onClick={() => setDomain(d)}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      <div className="journalForm__field">
        <label className="journalForm__label">
          Intensity — <span className="journalForm__intensityLabel">{INTENSITY_LABELS[intensity]}</span>
        </label>
        <div className="journalForm__intensityRow">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              className={`journalForm__intensityBtn${intensity === n ? " journalForm__intensityBtn--active" : ""}`}
              onClick={() => setIntensity(n)}
              aria-label={`Intensity ${n}: ${INTENSITY_LABELS[n]}`}
            >
              {n}
            </button>
          ))}
        </div>
      </div>

      <div className="journalForm__field">
        <label className="journalForm__label">Note (optional)</label>
        <textarea
          className="journalForm__textarea"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="What happened? Any context that might help…"
          rows={3}
        />
      </div>

      <button
        type="submit"
        className="journalForm__submit"
        disabled={!domain || submitting}
      >
        {submitting ? "Saving…" : "Add entry"}
      </button>
    </form>
  );
}

export default JournalEntryForm;
