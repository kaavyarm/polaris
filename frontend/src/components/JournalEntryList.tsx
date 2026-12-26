import { DOMAIN_COLORS } from "../data/domainColors";
import type { EntryType, JournalEntry, Valence } from "../types/api";

const ENTRY_TYPE_LABELS: Record<EntryType, { label: string; emoji: string }> = {
  behavior:        { label: "Challenging moment", emoji: "⚡" },
  observation:     { label: "Positive moment",    emoji: "✨" },
  therapy_session: { label: "Therapy session",    emoji: "🧩" },
  milestone:       { label: "Milestone",          emoji: "🌟" },
};

const INTENSITY_LABELS = ["", "Barely noticeable", "Mild", "Moderate", "Significant", "Most intense ever"];

function weekLabel(dateStr: string) {
  const d = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 1) return "Today";
  if (diffDays < 7) return "This week";
  if (diffDays < 14) return "Last week";
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric" });
}

function groupByWeek(entries: JournalEntry[]) {
  const groups: { label: string; entries: JournalEntry[] }[] = [];
  for (const e of entries) {
    const label = weekLabel(e.occurred_at);
    const group = groups.find((g) => g.label === label);
    if (group) group.entries.push(e);
    else groups.push({ label, entries: [e] });
  }
  return groups;
}

function ValenceDot({ valence }: { valence: Valence | null }) {
  if (!valence) return null;
  const colors = { positive: "#166534", negative: "#b91c1c", neutral: "#94a3b8" };
  return (
    <span
      className="journalEntry__valenceDot"
      role="img"
      style={{ background: colors[valence] }}
      title={valence}
      aria-label={valence}
    />
  );
}

interface JournalEntryListProps {
  entries: JournalEntry[];
  onDelete?: (entryId: string) => void;
}

function JournalEntryList({ entries, onDelete }: JournalEntryListProps) {
  if (!entries.length) {
    return (
      <div className="journalList__empty">
        <p>Nothing logged yet.</p>
        <p className="journalList__emptyHint">Use the form above to record your first observation.</p>
      </div>
    );
  }

  const groups = groupByWeek(entries);

  return (
    <div className="journalList">
      {groups.map((group) => (
        <div key={group.label} className="journalList__group">
          <h4 className="journalList__week">{group.label}</h4>
          {group.entries.map((entry) => {
            const typeInfo = (entry.entry_type && ENTRY_TYPE_LABELS[entry.entry_type]) || { emoji: "📝", label: "Observation" };
            const colors = DOMAIN_COLORS[entry.domain_tag] || DOMAIN_COLORS["Other"];
            const sf = entry.structured_fields || {};

            return (
              <div key={entry.id} className={`journalEntry journalEntry--${entry.valence || "neutral"}`}>
                <div className="journalEntry__topRow">
                  <div className="journalEntry__meta">
                    <span className="journalEntry__typeEmoji" title={typeInfo.label}>{typeInfo.emoji}</span>
                    <span
                      className="journalEntry__domain"
                      style={{ background: colors.bg, color: colors.text, borderColor: colors.border }}
                    >
                      {entry.domain_tag}
                    </span>
                    <ValenceDot valence={entry.valence} />
                    <span className={`journalEntry__intensity journalEntry__intensity--${entry.intensity}`}>
                      {INTENSITY_LABELS[entry.intensity]}
                    </span>
                  </div>
                  <div className="journalEntry__actions">
                    <span className="journalEntry__time">
                      {new Date(entry.occurred_at).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        hour: "numeric",
                        minute: "2-digit",
                      })}
                    </span>
                    {onDelete && (
                      <button
                        className="journalEntry__delete"
                        onClick={() => onDelete(entry.id)}
                        aria-label="Delete entry"
                      >
                        ×
                      </button>
                    )}
                  </div>
                </div>

                {sf.summary && <p className="journalEntry__summary">{sf.summary}</p>}
                {entry.free_text && (
                  <p className="journalEntry__text">{entry.free_text}</p>
                )}

                <div className="journalEntry__tags">
                  {sf.context_location && (
                    <span className="journalEntry__tag">📍 {sf.context_location}</span>
                  )}
                  {sf.therapy_type && (
                    <span className="journalEntry__tag">🧩 {sf.therapy_type}</span>
                  )}
                  {sf.therapy_hours && (
                    <span className="journalEntry__tag">⏱ {sf.therapy_hours}h</span>
                  )}
                  {sf.what_helped && (
                    <span className="journalEntry__tag journalEntry__tag--helped">✓ {sf.what_helped}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

export default JournalEntryList;
