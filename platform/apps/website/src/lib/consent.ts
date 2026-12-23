/**
 * The visitor's cookie choice. Only analytics needs consent (there is no advertising tracking).
 * The choice itself is kept in localStorage: storing a consent decision is strictly necessary under PECR.
 */
export type ConsentChoice = { analytics: boolean; at: string; v: 1 };

const KEY = "nxtgen_consent";
const CHANGE = "nxtgen:consent-change";
const OPEN = "nxtgen:consent-open";

export function readConsent(): ConsentChoice | null {
  try {
    const raw = window.localStorage.getItem(KEY);
    const c = raw ? (JSON.parse(raw) as Partial<ConsentChoice>) : null;
    return c && c.v === 1 && typeof c.analytics === "boolean" && typeof c.at === "string" ? (c as ConsentChoice) : null;
  } catch {
    return null; // storage blocked: behave as "not decided" (nothing optional runs)
  }
}

export function saveConsent(analytics: boolean) {
  const choice: ConsentChoice = { analytics, at: new Date().toISOString(), v: 1 };
  try {
    window.localStorage.setItem(KEY, JSON.stringify(choice));
  } catch {
    // storage blocked: the choice applies to this page view only
  }
  window.dispatchEvent(new CustomEvent<ConsentChoice>(CHANGE, { detail: choice }));
}

export function onConsentChange(fn: (c: ConsentChoice) => void) {
  const h = (e: Event) => fn((e as CustomEvent<ConsentChoice>).detail);
  window.addEventListener(CHANGE, h);
  return () => window.removeEventListener(CHANGE, h);
}

/** "Cookie settings" (footer) reopens the banner. */
export const openConsentSettings = () => window.dispatchEvent(new Event(OPEN));
export function onConsentOpen(fn: () => void) {
  window.addEventListener(OPEN, fn);
  return () => window.removeEventListener(OPEN, fn);
}

/** For useSyncExternalStore: the stored choice as a string (stable between renders), and change events. */
export function readConsentRaw(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}
export function subscribeConsent(cb: () => void) {
  window.addEventListener(CHANGE, cb);
  window.addEventListener("storage", cb); // another tab changed it
  return () => {
    window.removeEventListener(CHANGE, cb);
    window.removeEventListener("storage", cb);
  };
}

export const hasAnalyticsConsent = () => readConsent()?.analytics === true;
