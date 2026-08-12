const DIRECTION_ARROW = {
  improving: "↑",
  declining: "↓",
  stable: "→",
  new: "★",
};

const DIRECTION_CLASS = {
  improving: "scoreTrend__arrow--improving",
  declining: "scoreTrend__arrow--declining",
  stable: "scoreTrend__arrow--stable",
  new: "scoreTrend__arrow--new",
};

export default function ScoreTrendTable({ domainTrends }) {
  if (!domainTrends || Object.keys(domainTrends).length === 0) {
    return <p className="scoreTrend__empty">No domain scores recorded yet.</p>;
  }

  return (
    <table className="scoreTrend">
      <thead>
        <tr>
          <th className="scoreTrend__th">Domain</th>
          <th className="scoreTrend__th">Score</th>
          <th className="scoreTrend__th">Previous</th>
          <th className="scoreTrend__th">Trend</th>
        </tr>
      </thead>
      <tbody>
        {Object.entries(domainTrends).map(([domain, trend]) => (
          <tr key={domain} className="scoreTrend__row">
            <td className="scoreTrend__td scoreTrend__domain">{domain}</td>
            <td className="scoreTrend__td scoreTrend__score">{trend.current}</td>
            <td className="scoreTrend__td scoreTrend__prev">
              {trend.previous !== null && trend.previous !== undefined ? trend.previous : "—"}
            </td>
            <td className="scoreTrend__td">
              <span className={`scoreTrend__arrow ${DIRECTION_CLASS[trend.direction] ?? ""}`}>
                {DIRECTION_ARROW[trend.direction] ?? "?"}
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
