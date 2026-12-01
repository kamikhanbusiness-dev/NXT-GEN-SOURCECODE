import { parsePhoneNumberFromString } from 'libphonenumber-js';
import type { LeadSource, LeadStatus } from '@nxtgen/shared-types';

export interface Lead {
  id: string;
  fullName: string;
  email: string | null;
  emailNormalized: string | null;
  phone: string | null;
  phoneE164: string | null;
  postcode: string | null;
  message: string;
  source: LeadSource;
  attribution: Record<string, unknown>;
  status: LeadStatus;
  /** Why it was lost (staff, or the pipeline: "Quotation rejected", "Booking cancelled"…) */
  lostReason: string | null;
  score: number;
  assignedTo: string | null;
  duplicateOfId: string | null;
  serviceId: string | null;
  areaId: string | null;
  submissionCount: number;
  lastSubmittedAt: Date;
  lastContactedAt: Date | null;
  convertedQuotationId: string | null;
  convertedAppointmentId: string | null;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

const GMAIL_DOMAINS = new Set(['gmail.com', 'googlemail.com']);

/** Lower-case, trim; for Gmail also strip dots and +tags (john.smith+ads@gmail.com == johnsmith@gmail.com). */
export function normalizeEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const [local = '', domain = ''] = email.trim().toLowerCase().split('@');
  if (!local || !domain) return null;
  if (GMAIL_DOMAINS.has(domain)) return `${local.split('+')[0]!.replace(/\./g, '')}@gmail.com`;
  return `${local.split('+')[0]}@${domain}`;
}

/** E.164 using the business country as default (07… → +447…). */
export function normalizePhone(phone: string | null | undefined, defaultCountry: 'GB' = 'GB'): string | null {
  if (!phone) return null;
  const parsed = parsePhoneNumberFromString(phone, defaultCountry);
  return parsed?.isValid() ? parsed.number : null;
}

export const CLOSED_LEAD_STATUSES: readonly LeadStatus[] = ['won', 'lost', 'duplicate'];

export type DedupeDecision =
  | { action: 'create' }
  | { action: 'attach'; leadId: string; matchedOn: 'email' | 'phone' }
  | { action: 'create_linked'; duplicateOfId: string; matchedOn: 'email' | 'phone' };

/**
 * BUSINESS-RULES #11. `candidates` = leads matching normalised email or phone, newest first.
 * Open lead within the window → attach. Closed or older match → new lead linked via duplicate_of_id.
 */
export function decideDuplicate(
  incoming: { emailNormalized: string | null; phoneE164: string | null },
  candidates: Pick<Lead, 'id' | 'status' | 'emailNormalized' | 'phoneE164' | 'createdAt' | 'duplicateOfId'>[],
  windowDays: number,
  now: Date,
): DedupeDecision {
  const matchOf = (c: (typeof candidates)[number]) =>
    incoming.emailNormalized && c.emailNormalized === incoming.emailNormalized
      ? ('email' as const)
      : incoming.phoneE164 && c.phoneE164 === incoming.phoneE164
        ? ('phone' as const)
        : null;
  const matches = candidates
    .map((c) => ({ c, on: matchOf(c) }))
    .filter((m): m is { c: (typeof candidates)[number]; on: 'email' | 'phone' } => m.on !== null)
    .sort((a, b) => b.c.createdAt.getTime() - a.c.createdAt.getTime());
  if (matches.length === 0) return { action: 'create' };

  const windowStart = now.getTime() - windowDays * 86_400_000;
  const open = matches.find(
    (m) => !CLOSED_LEAD_STATUSES.includes(m.c.status) && m.c.createdAt.getTime() >= windowStart,
  );
  if (open) return { action: 'attach', leadId: open.c.id, matchedOn: open.on };

  const root = matches[0]!;
  return { action: 'create_linked', duplicateOfId: root.c.duplicateOfId ?? root.c.id, matchedOn: root.on };
}

/** Simple, explainable lead score 0–100. Tunable weights; recomputed on every submission. */
export function scoreLead(input: {
  hasEmail: boolean;
  hasPhone: boolean;
  source: LeadSource;
  inServiceArea: boolean | null;
  estimatedValueMinor?: number;
  submissionCount: number;
  wantsSoonDays?: number | null;
}): number {
  let s = 0;
  if (input.hasEmail) s += 10;
  if (input.hasPhone) s += 15;
  s +=
    (
      { quote_form: 20, booking: 25, callback: 20, contact_form: 10, referral: 20, phone: 15 } as Partial<
        Record<LeadSource, number>
      >
    )[input.source] ?? 5;
  if (input.inServiceArea === true) s += 15;
  if (input.inServiceArea === false) s -= 20;
  if ((input.estimatedValueMinor ?? 0) >= 300_000) s += 15;
  else if ((input.estimatedValueMinor ?? 0) >= 150_000) s += 10;
  if (input.submissionCount > 1) s += 5;
  if (input.wantsSoonDays !== undefined && input.wantsSoonDays !== null && input.wantsSoonDays <= 14) s += 10;
  return Math.max(0, Math.min(100, s));
}
