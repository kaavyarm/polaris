import { useState, type SubmitEvent } from "react";
import type { Auth } from "../hooks/useAuth";

interface AuthPageProps {
  auth: Auth;
  onAuthenticated: () => void;
}

function AuthPage({ auth, onAuthenticated }: AuthPageProps) {
  const [email, setEmail] = useState("");
  const [step, setStep] = useState<"email" | "sent">("email");
  const [devToken, setDevToken] = useState<string | null>(null);

  async function handleSendLink(e: SubmitEvent) {
    e.preventDefault();
    const res = await auth.sendLink(email);
    if (res) {
      setDevToken(res._dev_token ?? null);
      setStep("sent");
    }
  }

  async function handleDevVerify() {
    if (!devToken) return;
    const ok = await auth.verify(devToken);
    if (ok) onAuthenticated();
  }

  return (
    <main className="app">
      <section className="shell">
        {step === "email" ? (
          <form onSubmit={handleSendLink}>
            <div className="welcomeScreen__icon">🌟</div>
            <h1>Sign in to Polaris</h1>
            <p className="helper">
              Enter your email and we'll send you a sign-in link. No password needed.
            </p>
            <input
              className="otherInput"
              type="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoFocus
            />
            {auth.error && (
              <p style={{ color: "#b91c1c", marginTop: 8, fontSize: 14 }}>{auth.error}</p>
            )}
            <button className="primaryButton" type="submit" disabled={auth.loading}>
              {auth.loading ? "Sending…" : "Send sign-in link"}
            </button>
          </form>
        ) : (
          <div className="authSent">
            <div className="authSent__icon">📬</div>
            <h1 className="authSent__title">Check your inbox</h1>
            <p className="authSent__body">
              We sent a sign-in link to <strong>{email}</strong>.
              Click the link in that email to continue — it expires in 15 minutes.
            </p>
            <p className="authSent__hint">
              Can't find it? Check your spam folder, or{" "}
              <button type="button" className="authSent__retry" onClick={() => setStep("email")}>
                try a different email
              </button>
              .
            </p>

            {devToken && (
              <div className="authSent__devBanner">
                <span className="authSent__devLabel">Dev mode</span>
                <span className="authSent__devNote">No email configured — </span>
                <button type="button" className="authSent__devBtn" onClick={handleDevVerify}>
                  click to sign in
                </button>
              </div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}

export default AuthPage;
