import JournalEntryForm from "../components/JournalEntryForm";
import JournalEntryList from "../components/JournalEntryList";
import PatternsPanel from "../components/PatternsPanel";

function JournalPage({ entries, patterns, loading, onAddEntry, onDeleteEntry, onBack }) {
  return (
    <main className="app">
      <section className="shell">
        <div className="journalPage">
          <div className="journalPage__header">
            <button className="journalPage__backBtn" onClick={onBack}>
              ← Support Plan
            </button>
            <h1>Observation Journal</h1>
            <p>Track daily observations to reveal patterns across domains.</p>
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
