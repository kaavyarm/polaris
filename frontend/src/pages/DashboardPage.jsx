import ReassessmentPromptCard from "../components/ReassessmentPromptCard";
import ScoreTrendTable from "../components/ScoreTrendTable";

function OutcomeRatesTable({ outcomeRates }) {
  if (!outcomeRates || Object.keys(outcomeRates).length === 0) return null;
  return (
    <section className="dashboard__section">
      <h2 className="dashboard__sectionTitle">Outcome Rates by Domain</h2>
      <table className="outcomeTable">
        <thead>
          <tr>
            <th className="outcomeTable__th">Domain</th>
            <th className="outcomeTable__th">Tried</th>
            <th className="outcomeTable__th">Helped</th>
            <th className="outcomeTable__th">Rate</th>
          </tr>
        </thead>
        <tbody>
          {Object.entries(outcomeRates).map(([domain, rate]) => (
            <tr key={domain} className="outcomeTable__row">
              <td className="outcomeTable__td">{domain}</td>
              <td className="outcomeTable__td">{rate.tried}</td>
              <td className="outcomeTable__td">{rate.helpful}</td>
              <td className="outcomeTable__td">
                {rate.rate !== null && rate.rate !== undefined
                  ? `${Math.round(rate.rate * 100)}%`
                  : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function ActivePatternsSection({ patterns }) {
  if (!patterns?.length) return null;
  return (
    <section className="dashboard__section">
      <h2 className="dashboard__sectionTitle">Active Patterns</h2>
      <ul className="dashboard__patternList">
        {patterns.map((p) => (
          <li key={p.domain_tag} className="dashboard__patternItem">
            <span className="dashboard__patternDomain">{p.domain_tag}</span>
            <span className="dashboard__patternMeta">
              {p.entry_count} entries · avg intensity {p.avg_intensity.toFixed(1)}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function DashboardPage({ dashboard, loading, onBack, onStartAssessment }) {
  const handlePrint = () => window.print();

  return (
    <div className="dashboardPage">
      <div className="dashboardPage__header noprint">
        <div className="titleRow">
          <button className="backBtn" onClick={onBack}>← Recommendations</button>
          <h1 className="pageTitle">Progress Dashboard</h1>
          <button className="printBtn" onClick={handlePrint}>Print / PDF</button>
        </div>
      </div>

      {loading && !dashboard && (
        <p className="dashboard__loading">Loading dashboard…</p>
      )}

      {!loading && !dashboard && (
        <div className="dashboard__empty">
          <p>Complete an assessment to start tracking progress.</p>
          <button className="btn btn--primary" onClick={onStartAssessment}>Start assessment</button>
        </div>
      )}

      {dashboard && (
        <div className="dashboardPage__body">
          {dashboard.days_since_last_assessment !== null && (
            <p className="dashboard__daysSince noprint">
              Last assessment: {dashboard.days_since_last_assessment} days ago
            </p>
          )}

          {dashboard.reassessment_prompts?.length > 0 && (
            <section className="dashboard__section noprint">
              <h2 className="dashboard__sectionTitle">Recommendations</h2>
              <div className="dashboard__prompts">
                {dashboard.reassessment_prompts.map((p, i) => (
                  <ReassessmentPromptCard
                    key={i}
                    prompt={p}
                    onStartAssessment={onStartAssessment}
                  />
                ))}
              </div>
            </section>
          )}

          <section className="dashboard__section">
            <h2 className="dashboard__sectionTitle">Domain Scores</h2>
            <ScoreTrendTable domainTrends={dashboard.domain_trends} />
          </section>

          <OutcomeRatesTable outcomeRates={dashboard.outcome_rates} />

          <ActivePatternsSection patterns={dashboard.active_patterns} />
        </div>
      )}
    </div>
  );
}
