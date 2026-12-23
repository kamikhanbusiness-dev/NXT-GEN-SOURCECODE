import { hasAnalyticsConsent } from "./consent";

/**
 * How this visit started: the first page the visitor saw, the site that sent them, and any campaign tags.
 * Kept in memory for the visit (the site navigates client-side, so it survives moving between pages)
 * and sent with every enquiry. Nothing is written to the device unless the visitor accepted analytics,
 * in which case it is mirrored to sessionStorage so a reload or new tab keeps the first touch.
 */
type Touch = Record<string, string>;

const PARAMS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "gbraid", "wbraid", "msclkid", "fbclid"];
const SESSION_KEY = "nxtgen_first_touch";
let firstTouch: Touch | null = null;

function fromSession(): Touch | null {
  try {
    const raw = window.sessionStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Touch) : null;
  } catch {
    return null;
  }
}

/** Mirrors the first touch to sessionStorage, only with analytics consent. Called again when consent is given. */
export function persistFirstTouch() {
  if (!firstTouch || !hasAnalyticsConsent()) return;
  try {
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(firstTouch));
  } catch {
    // storage blocked: memory only
  }
}

/** Call once on the first page view of the visit. */
export function captureFirstTouch() {
  if (firstTouch) return;
  const saved = hasAnalyticsConsent() ? fromSession() : null;
  if (saved) {
    firstTouch = saved;
    return;
  }
  const t: Touch = { landing_path: window.location.pathname.slice(0, 200), first_seen_at: new Date().toISOString() };
  const q = new URLSearchParams(window.location.search);
  for (const k of PARAMS) {
    const v = q.get(k);
    if (v) t[k] = v.slice(0, 200);
  }
  // Only another site counts as a referrer (the API checks this again).
  try {
    if (document.referrer && new URL(document.referrer).host !== window.location.host) t.referrer = document.referrer.slice(0, 300);
  } catch {
    // malformed referrer: ignore
  }
  firstTouch = t;
  persistFirstTouch();
}

/** What an enquiry form sends: the first touch plus the page the form is on. */
export function currentAttribution(): Touch {
  if (!firstTouch) captureFirstTouch();
  return { ...firstTouch, form_path: window.location.pathname.slice(0, 200) };
}
