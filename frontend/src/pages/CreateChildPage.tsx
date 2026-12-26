import { useState, type SubmitEvent } from "react";
import AccountSection from "../components/AccountSection";
import { createChild, errorMessage } from "../services/api";
import type { Child } from "../types/api";

interface CreateChildPageProps {
  onCreated: (child: Child) => void;
}

function CreateChildPage({ onCreated }: CreateChildPageProps) {
  const [name, setName] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const child = await createChild(name.trim());
      onCreated(child);
    } catch (err) {
      setError(errorMessage(err));
      setSaving(false);
    }
  }

  return (
    <main className="app">
      <section className="shell">
        <form onSubmit={handleSubmit}>
          <h1>Who is this plan for?</h1>
          <p className="helper">A nickname or initials are fine. Only you can see it.</p>
          <label className="visuallyHidden" htmlFor="child-name">Child&apos;s name or nickname</label>
          <input
            id="child-name"
            className="otherInput"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Name or nickname"
            maxLength={255}
            required
            autoFocus
          />
          {error && <p className="accountSection__error" role="alert">{error}</p>}
          <button className="primaryButton" type="submit" disabled={saving || !name.trim()}>
            {saving ? "Saving…" : "Continue"}
          </button>
        </form>
        <AccountSection />
      </section>
    </main>
  );
}

export default CreateChildPage;
