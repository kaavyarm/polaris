function ProgressBar({ progress }: { progress: number }) {
  return (
    <div className="progressTrack">
      <div className="progressFill" style={{ width: `${progress}%` }} />
    </div>
  );
}

export default ProgressBar;
