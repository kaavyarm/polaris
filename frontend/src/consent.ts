const STORAGE_KEY = "polaris_consent";

// Bump when what we collect or share changes, so parents are asked again
const CONSENT_VERSION = 1;

interface Consent {
  version: number;
  analytics: boolean;
  agreed_at: string;
}

function readConsent(): Consent | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Consent | null;
    return saved?.version === CONSENT_VERSION ? saved : null;
  } catch {
    return null;
  }
}

export const hasConsent = () => readConsent() !== null;
export const hasAnalyticsConsent = () => readConsent()?.analytics === true;

export function saveConsent({ analytics }: Pick<Consent, "analytics">) {
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({ version: CONSENT_VERSION, analytics, agreed_at: new Date().toISOString() })
  );
}
