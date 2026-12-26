import ReassessmentPromptCard from "../components/ReassessmentPromptCard";
import { DOMAIN_COLORS } from "../data/domainColors";
import { getSupportLevel, type SupportLevel } from "../logic/scoringEngine";
import type { Dashboard, DomainTrend, Pattern, TrendDirection } from "../types/api";

const TREND_ARROW: Record<TrendDirection, string> = { improving: "↑", declining: "↓", stable: "→", new: "★" };
const TREND_COLOR: Record<TrendDirection, string> = { improving: "#166534", declining: "#b91c1c", stable: "#64748b", new: "#6366f1" };

const LEVEL_COLOR: Record<SupportLevel["color"], string> = { green: "#166534", yellow: "#854d0e", red: "#b91c1c" };

function DomainScoreCard({ domain, trend }: { domain: string; trend: DomainTrend }) {
  const colors = DOMAIN_COLORS[domain] || DOMAIN_COLORS["Other"];
  const level = getSupportLevel(trend.current);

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
        <span className="domainScoreCard__label" style={{ color: LEVEL_COLOR[level.color] }}>
          {level.label}
        </span>
        {trend.previous != null && (
          <p className="domainScoreCard__prev">
            Last time: {getSupportLevel(trend.previous).label.toLowerCase()}
          </p>
        )}
      </div>
    </div>
  );
}

function JournalInsightPanel({ patterns }: { patterns: Pattern[] }) {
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
          const intensityColor = intensity > 4 ? "#b91c1c" : intensity >= 3 ? "#854d0e" : "#166534";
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

function OutcomeRatesSection({ outcomeRates }: { outcomeRates: Dashboard["outcome_rates"] }) {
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

interface DashboardPageProps {
  dashboard: Dashboard | null;
  loading: boolean;
  onBack: () => void;
  onStartAssessment: () => void;
}

export default function DashboardPage({ dashboard, loading, onBack, onStartAssessment }: DashboardPageProps) {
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
              <h2 className="dashboard__sectionTitle">Support levels by area</h2>
              <p className="dashboard__sectionHint">
                Based on your answers, not a clinical assessment. Arrows show change since your last check-in.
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
