/**
 * Analytics wrapper. Set VITE_POSTHOG_KEY to enable PostHog.
 * Without a key the module is a no-op (events are logged to console in dev).
 * Even with a key, nothing loads until the parent opts in (see consent.js).
 * PostHog can be self-hosted — set VITE_POSTHOG_HOST to your instance URL.
 */

import type { PostHog } from "posthog-js";
import { hasAnalyticsConsent } from "./consent";

const KEY = import.meta.env.VITE_POSTHOG_KEY;
const HOST = import.meta.env.VITE_POSTHOG_HOST || "https://app.posthog.com";
const DEV = import.meta.env.DEV;

let _ph: PostHog | null = null;

export const ANALYTICS_AVAILABLE = Boolean(KEY);

export async function initAnalytics() {
  if (!KEY || _ph || !hasAnalyticsConsent()) return;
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

export function track(event: string, props: Record<string, unknown> = {}) {
  if (_ph) {
    _ph.capture(event, props);
  } else if (DEV) {
    console.debug("[analytics]", event, props);
  }
}

export function identify(userId: string) {
  _ph?.identify(userId);
}

export function analyticsReset() {
  _ph?.reset();
}
