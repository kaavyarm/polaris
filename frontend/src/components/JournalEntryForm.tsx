import { useState, type SubmitEvent } from "react";
import { DOMAIN_COLORS } from "../data/domainColors";
import { tokenStore } from "../services/api";
import JournalSuggest, { type ReviewableSuggestion } from "./JournalSuggest";
import type { EntryType, JournalDetails, NewJournalEntry, Valence } from "../types/api";

const AI_SUGGESTIONS = import.meta.env.VITE_AI_SUGGESTIONS === "true";

interface EntryTypeOption {
  value: EntryType;
  label: string;
  emoji: string;
  valence: Valence;
}

const ENTRY_TYPES: EntryTypeOption[] = [
  { value: "behavior",         label: "Challenging moment",  emoji: "⚡", valence: "negative" },
  { value: "observation",      label: "Positive moment",     emoji: "✨", valence: "positive" },
  { value: "therapy_session",  label: "Therapy session",     emoji: "🧩", valence: "neutral"  },
  { value: "milestone",        label: "Milestone!",          emoji: "🌟", valence: "positive" },
];

const DOMAINS = [
  "Communication",
  "Social Interaction",
  "Repetitive Behaviors",
  "Sensory Processing",
  "Emotional Regulation",
  "Daily Function",
  "Other / Not sure",
];

const DOMAIN_MAP: Partial<Record<string, string>> = {
  "Other / Not sure": "Other",
};

const LOCATIONS = ["Home", "School", "Therapy", "Public", "Other"];

const THERAPY_TYPES = [
  "ABA / Behaviour therapy",
  "Speech therapy",
  "Occupational therapy",
  "Physical therapy",
  "Play therapy",
  "Social skills group",
  "Other",
];

const INTENSITY_LABELS: Record<number, { label: string; color: string }> = {
  1: { label: "Barely noticeable", color: "#15803d" },
  2: { label: "Mild",              color: "#4d7c0f" },
  3: { label: "Moderate",          color: "#b45309" },
  4: { label: "Significant",       color: "#b91c1c" },
  5: { label: "Most intense ever", color: "#7f1d1d" },
};

interface JournalEntryFormProps {
  onSubmit: (entry: NewJournalEntry) => Promise<void>;
}

function JournalEntryForm({ onSubmit }: JournalEntryFormProps) {
  const [step, setStep] = useState(1);
  const [entryType, setEntryType] = useState<EntryTypeOption | null>(null);
  const [domain, setDomain] = useState("");
  const [intensity, setIntensity] = useState<number | null>(null);
  const [text, setText] = useState("");
  const [location, setLocation] = useState("");
  const [therapyType, setTherapyType] = useState("");
  const [therapyHours, setTherapyHours] = useState("");
  const [whatHelped, setWhatHelped] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [summary, setSummary] = useState<string | null>(null); // null until the parent uses a suggestion

  const isTherapy = entryType?.value === "therapy_session";

  function handleTypeSelect(type: EntryTypeOption) {
    setEntryType(type);
    setStep(2);
  }

  function handleSuggestion(suggestion: ReviewableSuggestion) {
    setDomain(suggestion.domain_tag === "Other" ? "Other / Not sure" : suggestion.domain_tag);
    setIntensity(suggestion.intensity);
    setText(suggestion.text);
    setSummary(suggestion.summary);
    setStep(4);
  }

  function handleDomainSelect(d: string) {
    setDomain(d);
    setStep((current) => Math.max(current, 3));
  }

  function handleIntensitySelect(n: number) {
    setIntensity(n);
    setStep(4);
  }

  const canSubmit = Boolean(entryType && domain && intensity && text.trim());

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    if (!entryType || !domain || !intensity || !text.trim()) {
      setError("Please describe what happened before saving.");
      return;
    }
    setError("");
    setSubmitting(true);

    const mappedDomain = DOMAIN_MAP[domain] || domain;
    const structured: JournalDetails = {};
    if (location) structured.context_location = location;
    if (isTherapy && therapyType) structured.therapy_type = therapyType;
    if (isTherapy && therapyHours) structured.therapy_hours = parseFloat(therapyHours);
    if (summary?.trim()) structured.summary = summary.trim();
    if (whatHelped.trim()) structured.what_helped = whatHelped.trim();

    await onSubmit({
      domain_tag: mappedDomain,
      intensity,
      valence: entryType.valence,
      entry_type: entryType.value,
      free_text: text.trim(),
      structured_fields: Object.keys(structured).length ? structured : null,
    });

    // Reset
    setStep(1);
    setEntryType(null);
    setDomain("");
    setIntensity(null);
    setText("");
    setLocation("");
    setTherapyType("");
    setTherapyHours("");
    setWhatHelped("");
    setSummary(null);
    setSubmitting(false);
  }

  return (
    <form className="journalForm" onSubmit={handleSubmit}>
      {/* Step 1 — Type */}
      <div className="journalForm__step">
        <p className="journalForm__stepLabel">What are you logging?</p>
        <div className="journalForm__typeGrid">
          {ENTRY_TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              className={`journalForm__typeBtn${entryType?.value === t.value ? " journalForm__typeBtn--active" : ""} journalForm__typeBtn--${t.valence}`}
              onClick={() => handleTypeSelect(t)}
            >
              <span className="journalForm__typeEmoji">{t.emoji}</span>
              <span className="journalForm__typeLabel">{t.label}</span>
            </button>
          ))}
        </div>
      </div>

      {AI_SUGGESTIONS && tokenStore.isLoggedIn() && step === 2 && (
        <JournalSuggest onSuggestion={handleSuggestion} />
      )}

      {summary !== null && (
        <p className="journalSuggest__review" role="status">
          These are AI suggestions and can be wrong. Check the area, intensity and summary before you
          save.
        </p>
      )}

      {step >= 2 && (
        <div className="journalForm__step">
          <p className="journalForm__stepLabel">Which area of development?</p>
          <div className="journalForm__domainGrid">
            {DOMAINS.map((d) => {
              const colorKey = DOMAIN_MAP[d] || d;
              const colors = DOMAIN_COLORS[colorKey] || DOMAIN_COLORS["Other"];
              const active = domain === d;
              return (
                <button
                  key={d}
                  type="button"
                  className={`journalForm__domainBtn${active ? " journalForm__domainBtn--active" : ""}`}
                  style={active ? { background: colors.bg, color: colors.text, borderColor: colors.border } : {}}
                  onClick={() => handleDomainSelect(d)}
                >
                  {d}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {step >= 3 && (
        <div className="journalForm__step">
          <p className="journalForm__stepLabel">
            How intense was it?
            {intensity && (
              <span className="journalForm__intensityHint" style={{ color: INTENSITY_LABELS[intensity].color }}>
                {" "}— {INTENSITY_LABELS[intensity].label}
              </span>
            )}
          </p>
          <div className="journalForm__intensityRow">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                type="button"
                className={`journalForm__intensityBtn${intensity === n ? " journalForm__intensityBtn--active" : ""}`}
                style={intensity === n ? { background: INTENSITY_LABELS[n].color, borderColor: INTENSITY_LABELS[n].color } : {}}
                onClick={() => handleIntensitySelect(n)}
                aria-label={`Intensity ${n}: ${INTENSITY_LABELS[n].label}`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}

      {step >= 4 && (
        <>
          <div className="journalForm__step">
            <label className="journalForm__stepLabel" htmlFor="jf-text">
              What happened?{" "}
              <span className="journalForm__required">required</span>
            </label>
            <textarea
              id="jf-text"
              className="journalForm__textarea"
              value={text}
              onChange={(e) => { setText(e.target.value); setError(""); }}
              placeholder={
                isTherapy
                  ? "What did you work on? Any wins or struggles to note…"
                  : entryType?.valence === "positive"
                  ? "What went well? What made this moment happen…"
                  : "What triggered it? What happened before, during, and after…"
              }
              rows={3}
            />
            {error && <p className="journalForm__error">{error}</p>}
          </div>

          {summary !== null && (
            <div className="journalForm__step">
              <label className="journalForm__stepLabel" htmlFor="jf-summary">
                Short summary <span className="journalForm__optional">(optional)</span>
              </label>
              <input
                id="jf-summary"
                className="otherInput"
                value={summary}
                maxLength={200}
                onChange={(e) => setSummary(e.target.value)}
              />
            </div>
          )}

          <div className="journalForm__extras">
            <div className="journalForm__extraRow">
              <p className="journalForm__extraLabel">Where were you? <span className="journalForm__optional">(optional)</span></p>
              <div className="journalForm__pillRow">
                {LOCATIONS.map((l) => (
                  <button
                    key={l}
                    type="button"
                    className={`journalForm__pill${location === l ? " journalForm__pill--active" : ""}`}
                    onClick={() => setLocation(location === l ? "" : l)}
                  >
                    {l}
                  </button>
                ))}
              </div>
            </div>

            {isTherapy && (
              <>
                <div className="journalForm__extraRow">
                  <p className="journalForm__extraLabel">Type of therapy <span className="journalForm__optional">(optional)</span></p>
                  <div className="journalForm__pillRow">
                    {THERAPY_TYPES.map((t) => (
                      <button
                        key={t}
                        type="button"
                        className={`journalForm__pill${therapyType === t ? " journalForm__pill--active" : ""}`}
                        onClick={() => setTherapyType(therapyType === t ? "" : t)}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="journalForm__extraRow">
                  <label className="journalForm__extraLabel" htmlFor="jf-hours">
                    How many hours? <span className="journalForm__optional">(optional)</span>
                  </label>
                  <input
                    id="jf-hours"
                    type="number"
                    min="0.25"
                    max="8"
                    step="0.25"
                    className="journalForm__hoursInput"
                    value={therapyHours}
                    onChange={(e) => setTherapyHours(e.target.value)}
                    placeholder="e.g. 1.5"
                  />
                </div>
              </>
            )}

            {entryType?.valence === "negative" && (
              <div className="journalForm__extraRow">
                <label className="journalForm__extraLabel" htmlFor="jf-helped">
                  What helped (if anything)? <span className="journalForm__optional">(optional)</span>
                </label>
                <textarea
                  id="jf-helped"
                  className="journalForm__textarea journalForm__textarea--sm"
                  value={whatHelped}
                  onChange={(e) => setWhatHelped(e.target.value)}
                  placeholder="e.g. deep pressure, visual schedule, quiet space…"
                  rows={2}
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            className="journalForm__submit"
            disabled={!canSubmit || submitting}
          >
            {submitting ? "Saving…" : "Save entry"}
          </button>
        </>
      )}
    </form>
  );
}

export default JournalEntryForm;
