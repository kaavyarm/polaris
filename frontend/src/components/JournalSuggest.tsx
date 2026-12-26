import { useState } from "react";
import { suggestJournalDetails } from "../services/api";
import type { JournalSuggestion } from "../types/api";

const MIN_LENGTH = 10;

/** Claude's suggestion plus the parent's own words. */
export type ReviewableSuggestion = JournalSuggestion & { text: string };

/** Optional shortcut: describe the moment first, then review what Claude suggests. */
interface JournalSuggestProps {
  onSuggestion: (suggestion: ReviewableSuggestion) => void;
}

function JournalSuggest({ onSuggestion }: JournalSuggestProps) {
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function handleSuggest() {
    setLoading(true);
    setFailed(false);
    try {
      const suggestion = await suggestJournalDetails(text.trim());
      onSuggestion({ ...suggestion, text });
    } catch {
      setFailed(true);
      setLoading(false);
    }
  }

  return (
    <div className="journalSuggest">
      <label className="journalForm__stepLabel" htmlFor="js-text">
        Describe it and we&apos;ll suggest the rest{" "}
        <span className="journalForm__optional">(optional)</span>
      </label>
      <textarea
        id="js-text"
        className="journalForm__textarea"
        rows={3}
        maxLength={5000}
        value={text}
        onChange={(e) => setText(e.target.value)}
        aria-describedby="js-privacy"
      />
      <p id="js-privacy" className="journalSuggest__privacy">
        If you press Suggest, this text is sent to Anthropic&apos;s Claude AI, which may keep it for up
        to 30 days. Please leave out names. Or skip this and choose an area below.
      </p>
      <button
        type="button"
        className="journalSuggest__btn"
        onClick={handleSuggest}
        disabled={loading || text.trim().length < MIN_LENGTH}
      >
        {loading ? "Reading…" : "Suggest"}
      </button>
      {failed && (
        <p className="journalForm__error" role="alert">
          No suggestion this time. Please choose an area below.
        </p>
      )}
    </div>
  );
}

export default JournalSuggest;
