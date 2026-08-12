/**
 * Analytics wrapper. Set VITE_POSTHOG_KEY to enable PostHog.
 * Without a key the module is a no-op (events are logged to console in dev).
 * PostHog can be self-hosted — set VITE_POSTHOG_HOST to your instance URL.
 */

const KEY = import.meta.env.VITE_POSTHOG_KEY;
const HOST = import.meta.env.VITE_POSTHOG_HOST || "https://app.posthog.com";
const DEV = import.meta.env.DEV;

let _ph = null;

export async function initAnalytics() {
  if (!KEY) return;
  try {
    const { default: posthog } = await import("posthog-js");
    posthog.init(KEY, {
      api_host: HOST,
      autocapture: false,
      capture_pageview: false,
      persistence: "localStorage",
    });
    _ph = posthog;
  } catch {
    // PostHog unavailable (offline, blocked) — degrade silently
  }
}

export function track(event, props = {}) {
  if (_ph) {
    _ph.capture(event, props);
  } else if (DEV) {
    console.debug("[analytics]", event, props);
  }
}

export function identify(userId) {
  _ph?.identify(String(userId));
}

export function analyticsReset() {
  _ph?.reset();
}
