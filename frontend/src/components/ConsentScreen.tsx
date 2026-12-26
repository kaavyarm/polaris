import { useState, type SubmitEvent } from "react";
import { ANALYTICS_AVAILABLE, initAnalytics } from "../analytics";
import { saveConsent } from "../consent";

interface ConsentScreenProps {
  onAgree: () => void;
  onBack: () => void;
}

function ConsentScreen({ onAgree, onBack }: ConsentScreenProps) {
  const [agreed, setAgreed] = useState(false);
  const [analytics, setAnalytics] = useState(false);

  async function handleSubmit(e: SubmitEvent) {
    e.preventDefault();
    saveConsent({ analytics });
    await initAnalytics();
    onAgree();
  }

  return (
    <form className="consentScreen" onSubmit={handleSubmit}>
      <h1>Before you start</h1>
      <p>You&apos;ll be answering questions about your child. Here is what happens to your answers.</p>
      <ul className="consentScreen__list">
        <li>
          <strong>What we ask about:</strong> your child&apos;s age range, any diagnoses you choose to
          share, and what you notice day to day.
        </li>
        <li>
          <strong>Where it&apos;s kept:</strong> in this browser. If you sign in, it&apos;s also saved to
          your account so you can see changes over time.
        </li>
        <li>
          <strong>What it isn&apos;t:</strong> a diagnosis or medical advice. Suggestions are a starting
          point for talking with professionals.
        </li>
        <li>
          <strong>Your control:</strong> skip sign-in, start over, or delete your account and
          everything in it at any time.
        </li>
      </ul>

      <label className="consentScreen__check">
        <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
        <span>
          I&apos;m this child&apos;s parent or legal guardian, and I agree to Polaris using my answers
          to build a support plan.
        </span>
      </label>

      {ANALYTICS_AVAILABLE && (
        <label className="consentScreen__check">
          <input type="checkbox" checked={analytics} onChange={(e) => setAnalytics(e.target.checked)} />
          <span>
            Optional: share which features I use, to help improve Polaris. This never includes my
            answers or journal text.
          </span>
        </label>
      )}

      <button className="primaryButton" type="submit" disabled={!agreed}>
        Agree and continue
      </button>
      <button className="backBtn" type="button" onClick={onBack}>
        Back
      </button>
    </form>
  );
}

export default ConsentScreen;
