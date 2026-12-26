import { getSupportLevel } from "../logic/scoringEngine";

function ScoreCard({ section, score }: { section: string; score: number }) {
  const support = getSupportLevel(score);

  return (
    <div className={`scoreCard ${support.color}`}>
      <span>{section}</span>
      <strong>{score}%</strong>
      <p>{support.label}</p>
    </div>
  );
}

export default ScoreCard;
