import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryState {
  error: Error | null;
}

export default class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Uncaught render error:", error, info.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <main className="app">
          <section className="shell" style={{ textAlign: "center", padding: "48px 40px" }}>
            <div style={{ fontSize: 40, marginBottom: 16 }}>⚠️</div>
            <h2 style={{ color: "var(--text-primary)", marginBottom: 12 }}>Something went wrong</h2>
            <p style={{ color: "var(--text-secondary)", marginBottom: 28 }}>
              An unexpected error occurred. Refreshing the page will usually fix it.
            </p>
            <button
              className="primaryButton"
              style={{ marginTop: 0 }}
              onClick={() => window.location.reload()}
            >
              Refresh page
            </button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}
