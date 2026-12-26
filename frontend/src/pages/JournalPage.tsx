import JournalEntryForm from "../components/JournalEntryForm";
import JournalEntryList from "../components/JournalEntryList";
import PatternsPanel from "../components/PatternsPanel";
import type { JournalEntry, NewJournalEntry, Pattern } from "../types/api";

interface JournalPageProps {
  entries: JournalEntry[];
  patterns: Pattern[];
  loading: boolean;
  onAddEntry: (entry: NewJournalEntry) => Promise<void>;
  onDeleteEntry: (entryId: string) => void;
  onBack: () => void;
}

function JournalPage({ entries, patterns, loading, onAddEntry, onDeleteEntry, onBack }: JournalPageProps) {
  return (
    <main className="app">
      <section className="shell">
        <div className="journalPage">
          <div className="journalPage__header">
            <button className="journalPage__backBtn" onClick={onBack}>
              ← Support Plan
            </button>
            <h1>Journal</h1>
            <p>Log moments — good and hard. Patterns appear over time.</p>
          </div>

          <JournalEntryForm onSubmit={onAddEntry} />

          {patterns.length > 0 && (
            <PatternsPanel patterns={patterns} />
          )}

          <div className="journalPage__entries">
            <h3 className="journalPage__entriesTitle">
              Recent entries {entries.length > 0 ? `(${entries.length})` : ""}
            </h3>
            {loading ? (
              <p className="journalPage__loading">Loading entries…</p>
            ) : (
              <JournalEntryList entries={entries} onDelete={onDeleteEntry} />
            )}
          </div>
        </div>
      </section>
    </main>
  );
}

export default JournalPage;
