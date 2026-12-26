import type { Pattern } from "../types/api";

const INTENSITY_COLORS = {
  low: "#15803d",   // avg < 3
  mid: "#b45309",   // avg 3–4
  high: "#b91c1c",  // avg > 4
};

function intensityColor(avg: number) {
  if (avg > 4) return INTENSITY_COLORS.high;
  if (avg >= 3) return INTENSITY_COLORS.mid;
  return INTENSITY_COLORS.low;
}

function PatternsPanel({ patterns }: { patterns: Pattern[] }) {
  if (patterns.length === 0) return null;

  return (
    <div className="patternsPanel">
      <h3 className="patternsPanel__title">Patterns detected</h3>
      <p className="patternsPanel__subtitle">
        Based on your journal entries from the last 14 days. Resources in these domains have been boosted in your support plan.
      </p>
      <div className="patternsPanel__list">
        {patterns.map((p) => (
          <div key={p.domain_tag} className="patternCard">
            <div className="patternCard__domain">{p.domain_tag}</div>
            <div className="patternCard__stats">
              <span className="patternCard__count">{p.entry_count} entries</span>
              <span
                className="patternCard__intensity"
                style={{ color: intensityColor(p.avg_intensity) }}
              >
                avg {p.avg_intensity.toFixed(1)} intensity
              </span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default PatternsPanel;
