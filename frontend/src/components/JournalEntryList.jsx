const INTENSITY_LABELS = ["", "Mild", "Moderate", "Noticeable", "Significant", "Severe"];

function weekLabel(dateStr) {
  const d = new Date(dateStr);
  const now = new Date();
  const diffDays = Math.floor((now - d) / (1000 * 60 * 60 * 24));
  if (diffDays < 7) return "This week";
  if (diffDays < 14) return "Last week";
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric" });
}

function groupByWeek(entries) {
  const groups = [];
  const seen = new Map();
  for (const e of entries) {
    const label = weekLabel(e.occurred_at);
    if (!seen.has(label)) {
      seen.set(label, groups.length);
      groups.push({ label, entries: [] });
    }
    groups[seen.get(label)].entries.push(e);
  }
  return groups;
}

function JournalEntryList({ entries, onDelete }) {
  if (!entries.length) {
    return (
      <p className="journalList__empty">
        No entries yet. Log your first observation above.
      </p>
    );
  }

  const groups = groupByWeek(entries);

  return (
    <div className="journalList">
      {groups.map((group) => (
        <div key={group.label} className="journalList__group">
          <h4 className="journalList__week">{group.label}</h4>
          {group.entries.map((entry) => (
            <div key={entry.id} className="journalEntry">
              <div className="journalEntry__left">
                <span className="journalEntry__domain">{entry.domain_tag}</span>
                <span className={`journalEntry__intensity journalEntry__intensity--${entry.intensity}`}>
                  {INTENSITY_LABELS[entry.intensity]}
                </span>
              </div>
              <div className="journalEntry__right">
                {entry.free_text && (
                  <p className="journalEntry__text">{entry.free_text}</p>
                )}
                <span className="journalEntry__time">
                  {new Date(entry.occurred_at).toLocaleDateString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </span>
              </div>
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
          ))}
        </div>
      ))}
    </div>
  );
}

export default JournalEntryList;
