import { createLandingClient, NxtgenApiError } from "@nxtgen/landing-page-contract/client";

/**
 * Website enquiries → Sales in the admin portal: the contact form and call-back requests become Leads,
 * the instant quote wizard (/get-a-quote) becomes a Quotation.
 * Sent from the browser straight to the public API so its per-visitor rate limits and spam checks
 * (honeypot, time-trap) see the real visitor. The API allows this site's origin via CORS_PUBLIC_ORIGINS.
 */
export type LeadInput = {
  kind: "contact_form" | "callback";
  fullName: string;
  email?: string;
  phone?: string;
  postcode?: string;
  message?: string;
  service?: string;
  consentMarketing?: boolean;
  /** Honeypot: a hidden field real visitors never fill. */
  website?: string;
  /** When the form was shown (ms); instant submissions are treated as bots. */
  startedAt: number;
};

export type LeadResult = { ok: true } | { ok: false; error: string; fields: Record<string, string[]> };

const UTM = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid"];

function attribution(): Record<string, string> {
  const out: Record<string, string> = { landing_path: window.location.pathname.slice(0, 200) };
  const q = new URLSearchParams(window.location.search);
  for (const k of UTM) {
    const v = q.get(k);
    if (v) out[k] = v.slice(0, 200);
  }
  if (document.referrer) out.referrer = document.referrer.slice(0, 500);
  return out;
}

const clean = (v?: string) => (v && v.trim() ? v.trim() : undefined);

export async function submitLead(input: LeadInput): Promise<LeadResult> {
  const baseUrl = process.env.NEXT_PUBLIC_NXTGEN_API_URL;
  if (!baseUrl) return { ok: false, error: "Online enquiries are unavailable right now. Please call us instead.", fields: {} };
  try {
    await createLandingClient({ baseUrl }).submitLead({
      kind: input.kind,
      fullName: input.fullName.trim(),
      email: clean(input.email),
      phone: clean(input.phone),
      postcode: clean(input.postcode)?.toUpperCase(),
      message: clean(input.message),
      service: clean(input.service),
      consentMarketing: input.consentMarketing,
      website: input.website ?? "",
      startedAt: input.startedAt,
      attribution: attribution(),
    });
    return { ok: true };
  } catch (e) {
    if (e instanceof NxtgenApiError) {
      if (e.status === 429) return { ok: false, error: "Too many attempts. Please wait a minute and try again, or call us.", fields: {} };
      if (e.code === "VALIDATION_FAILED") return { ok: false, error: "Please check the highlighted fields.", fields: e.fieldErrors };
      if (e.code === "SPAM_REJECTED") return { ok: false, error: "We couldn't accept that message. Please call us instead.", fields: {} };
    }
    return { ok: false, error: "Sorry, we couldn't send that just now. Please check your connection and try again, or call us.", fields: {} };
  }
}

/** Instant quote wizard → a priced quotation in Sales (validated and re-priced by the API). */
export type QuoteRequestResult =
  | { ok: true; reference: string; title: string; message: string; estimate: { min: number; max: number; annualMin: number | null; annualMax: number | null } | null }
  | { ok: false; error: string; fields: Record<string, string[]> };

export async function submitQuoteRequest(body: Record<string, unknown>): Promise<QuoteRequestResult> {
  const baseUrl = process.env.NEXT_PUBLIC_NXTGEN_API_URL;
  if (!baseUrl) return { ok: false, error: "Online quotes are unavailable right now. Please call us instead.", fields: {} };
  try {
    const r = await createLandingClient({ baseUrl }).submitQuoteRequest({ ...body, website: body.website ?? "", attribution: attribution() });
    return { ok: true, reference: r.reference, title: r.title, message: r.message, estimate: r.estimate };
  } catch (e) {
    if (e instanceof NxtgenApiError) {
      if (e.status === 429) return { ok: false, error: "Too many attempts. Please wait a minute and try again, or call us.", fields: {} };
      if (e.code === "VALIDATION_FAILED") return { ok: false, error: "Please check the highlighted fields.", fields: e.fieldErrors };
    }
    return { ok: false, error: "Sorry, we couldn't send your request just now. Please check your connection and try again, or call us.", fields: {} };
  }
}

/** "Email me my estimate" from the quote wizard (the API re-prices the answers and sends a fixed email). */
export type EmailEstimateResult = { ok: true } | { ok: false; error: string; fields: Record<string, string[]> };

export async function emailEstimate(body: Record<string, unknown>): Promise<EmailEstimateResult> {
  const baseUrl = process.env.NEXT_PUBLIC_NXTGEN_API_URL;
  if (!baseUrl) return { ok: false, error: "Emailing estimates is unavailable right now. Please call us instead.", fields: {} };
  try {
    await createLandingClient({ baseUrl }).emailEstimate({ ...body, website: body.website ?? "", attribution: attribution() });
    return { ok: true };
  } catch (e) {
    if (e instanceof NxtgenApiError) {
      if (e.status === 429) return { ok: false, error: "Too many attempts. Please wait a minute and try again, or call us.", fields: {} };
      if (e.code === "VALIDATION_FAILED") return { ok: false, error: "Please check the highlighted fields.", fields: e.fieldErrors };
    }
    return { ok: false, error: "Sorry, we couldn't send that just now. Please check your connection and try again.", fields: {} };
  }
}
