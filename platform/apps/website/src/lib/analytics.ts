/**
 * Google Analytics 4 events. A no-op until the visitor accepts analytics and gtag has loaded
 * (components/consent/Analytics.tsx), so callers never need to check consent themselves.
 */
type Gtag = (...args: unknown[]) => void;

export type AnalyticsEvent =
  | "quote_submitted"
  | "contact_submitted"
  | "callback_submitted"
  | "estimate_emailed"
  | "phone_click"
  | "email_click"
  | "whatsapp_click";

export function track(event: AnalyticsEvent, params: Record<string, string | number | undefined> = {}) {
  const gtag = (window as unknown as { gtag?: Gtag }).gtag;
  if (typeof gtag === "function") gtag("event", event, params);
}
