import ReassessmentPromptCard from "../components/ReassessmentPromptCard";
import { DOMAIN_COLORS } from "../data/domainColors";

const TREND_ARROW = { improving: "↑", declining: "↓", stable: "→", new: "★" };
const TREND_COLOR = { improving: "#16a34a", declining: "#dc2626", stable: "#64748b", new: "#6366f1" };

function scoreColor(score) {
  if (score <= 50) return "#dc2626";
  if (score <= 70) return "#d97706";
  return "#16a34a";
}

function scoreLabel(score) {
  if (score <= 50) return "Needs support";
  if (score <= 70) return "Some challenges";
  return "Doing well";
}

function DomainScoreCard({ domain, trend }) {
  const colors = DOMAIN_COLORS[domain] || DOMAIN_COLORS["Other"];
  const score = trend.current;
  const color = scoreColor(score);
  const pct = Math.max(4, score);

  return (
    <div className="domainScoreCard" style={{ borderColor: colors.border }}>
      <div className="domainScoreCard__header" style={{ background: colors.bg }}>
        <span className="domainScoreCard__name" style={{ color: colors.text }}>{domain}</span>
        {trend.direction && trend.direction !== "new" && (
          <span
            className="domainScoreCard__trend"
            style={{ color: TREND_COLOR[trend.direction] }}
            title={trend.direction}
          >
            {TREND_ARROW[trend.direction]}
          </span>
        )}
      </div>
      <div className="domainScoreCard__body">
        <div className="domainScoreCard__barWrap">
          <div
            className="domainScoreCard__bar"
            style={{ width: `${pct}%`, background: color }}
          />
        </div>
        <div className="domainScoreCard__footer">
          <span className="domainScoreCard__score" style={{ color }}>{score}</span>
          <span className="domainScoreCard__label" style={{ color }}>{scoreLabel(score)}</span>
        </div>
        {trend.previous != null && (
          <p className="domainScoreCard__prev">
            Previous: {trend.previous}
          </p>
        )}
      </div>
    </div>
  );
}

function JournalInsightPanel({ patterns }) {
  if (!patterns?.length) return null;
  return (
    <section className="dashboard__section">
      <h2 className="dashboard__sectionTitle">What your journal is showing</h2>
      <p className="dashboard__sectionHint">
        Based on entries from the last 14 days. Areas with repeated observations are highlighted in your support plan.
      </p>
      <div className="insightCards">
        {patterns.map((p) => {
          const colors = DOMAIN_COLORS[p.domain_tag] || DOMAIN_COLORS["Other"];
          const intensity = p.avg_intensity;
          const intensityColor = intensity > 4 ? "#dc2626" : intensity >= 3 ? "#d97706" : "#16a34a";
          return (
            <div
              key={p.domain_tag}
              className="insightCard"
              style={{ borderColor: colors.border, background: colors.bg }}
            >
              <span className="insightCard__domain" style={{ color: colors.text }}>{p.domain_tag}</span>
              <span className="insightCard__count">{p.entry_count} observations</span>
              <span className="insightCard__intensity" style={{ color: intensityColor }}>
                avg intensity {p.avg_intensity.toFixed(1)}/5
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function OutcomeRatesSection({ outcomeRates }) {
  if (!outcomeRates || Object.keys(outcomeRates).length === 0) return null;
  const entries = Object.entries(outcomeRates).filter(([, r]) => r.tried > 0);
  if (!entries.length) return null;

  return (
    <section className="dashboard__section">
      <h2 className="dashboard__sectionTitle">What's been working</h2>
      <p className="dashboard__sectionHint">Resources you've tried and marked as helpful.</p>
      <div className="outcomeCards">
        {entries.map(([domain, rate]) => (
          <div key={domain} className="outcomeCard">
            <span className="outcomeCard__domain">{domain}</span>
            <span className="outcomeCard__stats">
              {rate.helpful} of {rate.tried} helped
              {rate.rate != null && (
                <span className="outcomeCard__rate"> · {Math.round(rate.rate * 100)}%</span>
              )}
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export default function DashboardPage({ dashboard, loading, onBack, onStartAssessment }) {
  const handlePrint = () => window.print();

  return (
    <div className="dashboardPage">
      <div className="dashboardPage__header noprint">
        <div className="titleRow">
          <button className="backBtn" onClick={onBack}>← Support Plan</button>
          <h1 className="pageTitle">Progress</h1>
          <button className="printBtn" onClick={handlePrint} title="Save as PDF via your browser's print dialog">
            Export PDF
          </button>
        </div>
      </div>

      {loading && !dashboard && (
        <p className="dashboard__loading">Loading…</p>
      )}

      {!loading && !dashboard && (
        <div className="dashboard__empty">
          <div className="dashboard__emptyIcon">📊</div>
          <h2 className="dashboard__emptyTitle">Nothing to show yet</h2>
          <p className="dashboard__emptyText">
            Your progress charts will appear here as you complete check-ins and log observations in the journal.
            Start by logging a few observations this week.
          </p>
          <button className="btn btn--primary" onClick={onBack}>Go to Journal</button>
        </div>
      )}

      {dashboard && (
        <div className="dashboardPage__body">
          {dashboard.days_since_last_assessment != null && (
            <p className="dashboard__daysSince noprint">
              Last check-in: {dashboard.days_since_last_assessment === 0
                ? "today"
                : `${dashboard.days_since_last_assessment} day${dashboard.days_since_last_assessment !== 1 ? "s" : ""} ago`}
            </p>
          )}

          {dashboard.reassessment_prompts?.length > 0 && (
            <section className="dashboard__section noprint">
              <h2 className="dashboard__sectionTitle">Suggested next steps</h2>
              <div className="dashboard__prompts">
                {dashboard.reassessment_prompts.map((p, i) => (
                  <ReassessmentPromptCard key={i} prompt={p} onStartAssessment={onStartAssessment} />
                ))}
              </div>
            </section>
          )}

          {dashboard.domain_trends && Object.keys(dashboard.domain_trends).length > 0 && (
            <section className="dashboard__section">
              <h2 className="dashboard__sectionTitle">Domain scores</h2>
              <p className="dashboard__sectionHint">
                Scores are on a 0–100 scale. Higher is better. Scores update each time you complete a check-in.
              </p>
              <div className="domainScoreGrid">
                {Object.entries(dashboard.domain_trends).map(([domain, trend]) => (
                  <DomainScoreCard key={domain} domain={domain} trend={trend} />
                ))}
              </div>
            </section>
          )}

          <JournalInsightPanel patterns={dashboard.active_patterns} />

          <OutcomeRatesSection outcomeRates={dashboard.outcome_rates} />
        </div>
      )}
    </div>
  );
}
