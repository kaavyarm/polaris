function ProgressBar({ progress }) {
  return (
    <div className="progressTrack">
      <div className="progressFill" style={{ width: `${progress}%` }} />
    </div>
  );
}

export default ProgressBar;