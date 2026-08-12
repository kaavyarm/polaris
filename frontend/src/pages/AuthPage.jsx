import { useState } from "react";

function AuthPage({ auth, onAuthenticated }) {
  const [email, setEmail] = useState("");
  const [token, setToken] = useState("");
  const [step, setStep] = useState("email"); // "email" | "token"
  const [devToken, setDevToken] = useState(null);

  async function handleSendLink(e) {
    e.preventDefault();
    const res = await auth.sendLink(email);
    if (res) {
      setDevToken(res._dev_token ?? null);
      setStep("token");
    }
  }

  async function handleVerify(e) {
    e.preventDefault();
    const ok = await auth.verify(token);
    if (ok) onAuthenticated();
  }

  return (
    <main className="app">
      <section className="shell">
        {step === "email" ? (
          <form onSubmit={handleSendLink}>
            <p className="eyebrow">Polaris</p>
            <h1>Sign in to save your progress</h1>
            <p className="helper">
              Enter your email and we'll send a sign-in link. No password needed.
            </p>
            <input
              className="otherInput"
              type="email"
              placeholder="your@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            {auth.error && <p style={{ color: "#dc2626", marginTop: 8 }}>{auth.error}</p>}
            <button className="primaryButton" type="submit" disabled={auth.loading}>
              {auth.loading ? "Sending…" : "Send sign-in link"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify}>
            <p className="eyebrow">Check your email</p>
            <h1>Enter your sign-in code</h1>
            <p className="helper">
              Paste the token from the sign-in link (or from the{" "}
              <code>_dev_token</code> in the API response during development).
            </p>
            {devToken && (
              <p
                className="modal__reason"
                style={{ cursor: "pointer" }}
                onClick={() => setToken(devToken)}
              >
                <span className="modal__reasonLabel">Dev mode — click to fill: </span>
                {devToken}
              </p>
            )}
            <input
              className="otherInput"
              type="text"
              placeholder="Paste token here"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
            />
            {auth.error && <p style={{ color: "#dc2626", marginTop: 8 }}>{auth.error}</p>}
            <button className="primaryButton" type="submit" disabled={auth.loading}>
              {auth.loading ? "Verifying…" : "Sign in"}
            </button>
            <button
              type="button"
              className="backBtn"
              style={{ marginLeft: 12 }}
              onClick={() => setStep("email")}
            >
              Back
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

export default AuthPage;
