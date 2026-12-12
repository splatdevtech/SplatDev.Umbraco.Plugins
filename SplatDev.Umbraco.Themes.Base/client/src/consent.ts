export const CONSENT_KEY = "sd-consent";
export const CONSENT_EVENT = "sd-consent-change";
export const CONSENT_RESET_EVENT = "sd-consent-reset";

export type ConsentCategory = "analytics" | "marketing";
export interface ConsentRecord {
  v: 1;
  analytics: boolean;
  marketing: boolean;
  at: string;
}

/** The stored choice, or null when none exists, it is malformed or its version is unknown. */
export function readConsent(): ConsentRecord | null {
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (!raw) return null;
    const r = JSON.parse(raw);
    if (!r || typeof r !== "object" || r.v !== 1) return null;
    if (typeof r.analytics !== "boolean" || typeof r.marketing !== "boolean") return null;
    return { v: 1, analytics: r.analytics, marketing: r.marketing, at: String(r.at ?? "") };
  } catch {
    return null;
  }
}

export function hasConsent(category: ConsentCategory): boolean {
  const r = readConsent();
  return r ? r[category] === true : false;
}

/** Stores the choice and announces it on window. */
export function writeConsent(choice: { analytics: boolean; marketing: boolean }): ConsentRecord {
  const record: ConsentRecord = {
    v: 1,
    analytics: choice.analytics,
    marketing: choice.marketing,
    at: new Date().toISOString(),
  };
  try {
    window.localStorage.setItem(CONSENT_KEY, JSON.stringify(record));
  } catch {
    /* storage unavailable: the event still fires for this page view */
  }
  window.dispatchEvent(
    new CustomEvent(CONSENT_EVENT, { detail: { analytics: record.analytics, marketing: record.marketing } }),
  );
  return record;
}

/** Forgets the stored choice, announces "no consent" and asks connected banners to show again. */
export function resetConsent(): void {
  try {
    window.localStorage.removeItem(CONSENT_KEY);
  } catch {
    /* storage unavailable */
  }
  window.dispatchEvent(new CustomEvent(CONSENT_EVENT, { detail: { analytics: false, marketing: false } }));
  window.dispatchEvent(new CustomEvent(CONSENT_RESET_EVENT));
}
