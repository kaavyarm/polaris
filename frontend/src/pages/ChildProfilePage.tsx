import { useEffect, useState } from "react";
import AccountSection from "../components/AccountSection";
import { getSupportLevel } from "../logic/scoringEngine";
import { errorMessage, getChild } from "../services/api";
import type { Child } from "../types/api";

interface ChildProfilePageProps {
  childId: string;
  onStartAssessment: () => void;
  onViewSupport: () => void;
  onBack: () => void;
}

function ChildProfilePage({ childId, onStartAssessment, onViewSupport, onBack }: ChildProfilePageProps) {
  const [child, setChild] = useState<Child | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getChild(childId)
      .then(setChild)
      .catch((e) => setError(errorMessage(e)))
      .finally(() => setLoading(false));
  }, [childId]);

  if (loading) {
    return (
      <main className="app">
        <section className="shell">
          <p className="helper">Loading profile…</p>
        </section>
      </main>
    );
  }

  if (error || !child) {
    return (
      <main className="app">
        <section className="shell">
          <p className="helper" style={{ color: "#b91c1c" }}>
            {error ?? "Profile not found."}
          </p>
          <button className="backBtn" onClick={onBack}>Back</button>
          <AccountSection />
        </section>
      </main>
    );
  }

  const lastDate = child.latest_assessment_completed_at
    ? new Date(child.latest_assessment_completed_at).toLocaleDateString("en-US", {
        year: "numeric", month: "long", day: "numeric",
      })
    : null;

  return (
    <main className="app">
      <section className="shell">
        <p className="eyebrow">Child Profile</p>
        <h1>{child.name}</h1>

        {lastDate ? (
          <p className="helper">Last assessment: {lastDate}</p>
        ) : (
          <p className="helper">No assessments completed yet.</p>
        )}

        {child.domain_scores.length > 0 && (
          <div className="scoreGrid" style={{ marginTop: 24 }}>
            {child.domain_scores.map((ds) => {
              const level = getSupportLevel(ds.score);
              return (
                <div key={ds.domain} className={`scoreCard ${level.color}`}>
                  <span>{ds.domain}</span>
                  <p>{level.label}</p>
                </div>
              );
            })}
          </div>
        )}

        <div style={{ marginTop: 32, display: "flex", gap: 12, flexWrap: "wrap" }}>
          <button className="primaryButton" style={{ marginTop: 0 }} onClick={onStartAssessment}>
            Start new assessment
          </button>
          {child.domain_scores.length > 0 && (
            <button className="primaryButton" style={{ marginTop: 0 }} onClick={onViewSupport}>
              View support plan
            </button>
          )}
        </div>

        <button className="backBtn" onClick={onBack}>Back</button>
        <AccountSection />
      </section>
    </main>
  );
}

export default ChildProfilePage;
