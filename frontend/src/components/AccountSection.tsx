import { useState } from "react";
import { analyticsReset } from "../analytics";
import { deleteAccount, logout } from "../services/api";

/** Removes everything Polaris saved in this browser and reloads to a fresh start. */
function clearThisDevice() {
  Object.keys(localStorage)
    .filter((key) => key.startsWith("polaris_"))
    .forEach((key) => localStorage.removeItem(key));
  analyticsReset();
  window.location.assign("/");
}

function AccountSection() {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSignOut() {
    setBusy(true);
    await logout();
    clearThisDevice();
  }

  async function handleDelete() {
    setBusy(true);
    setError(null);
    try {
      await deleteAccount();
      clearThisDevice();
    } catch {
      setError("We couldn't delete your account. Nothing was removed. Please try again.");
      setBusy(false);
    }
  }

  return (
    <section className="accountSection">
      <h2>Your account</h2>
      <p>Signing out also clears this browser. Your saved data stays in your account.</p>
      <button className="accountSection__btn" onClick={handleSignOut} disabled={busy}>
        Sign out
      </button>

      {!confirming ? (
        <button
          className="accountSection__btn accountSection__btn--danger"
          onClick={() => setConfirming(true)}
          disabled={busy}
        >
          Delete account
        </button>
      ) : (
        <div className="accountSection__confirm" role="alert">
          <p>
            <strong>Delete your account?</strong> This permanently removes your child&apos;s profile,
            assessments, journal and saved resources. It can&apos;t be undone.
          </p>
          <button
            className="accountSection__btn accountSection__btn--danger"
            onClick={handleDelete}
            disabled={busy}
          >
            {busy ? "Deleting…" : "Yes, delete everything"}
          </button>
          <button className="accountSection__btn" onClick={() => setConfirming(false)} disabled={busy}>
            Keep my account
          </button>
        </div>
      )}
      {error && <p className="accountSection__error" role="alert">{error}</p>}
    </section>
  );
}

export default AccountSection;
