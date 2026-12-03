import { parsePhoneNumberFromString } from 'libphonenumber-js';
import { canMoveLead, type LeadSource, type LeadStatus } from '@nxtgen/shared-types';
import { DomainError } from '../shared/domain-error';

/** A website enquiry (contact form, call-back) or one the Owner added by hand (spec §2.4). */
export interface Lead {
  id: string;
  reference: string;
  fullName: string;
  email: string | null;
  emailNormalized: string | null;
  phone: string | null;
  phoneE164: string | null;
  postcode: string | null;
  message: string;
  serviceId: string | null;
  serviceLabel: string;
  source: LeadSource;
  status: LeadStatus;
  notInterestedReason: string | null;
  attribution: Record<string, unknown>;
  consentMarketing: boolean;
  submissionCount: number;
  lastSubmittedAt: Date;
  lastContactedAt: Date | null;
  closedAt: Date | null;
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

/** Leads the Owner is still working: a repeat enquiry joins one of these instead of making a new lead. */
export const OPEN_LEAD_STATUSES: readonly LeadStatus[] = ['new', 'contacted'];

export type DedupeDecision = { action: 'create' } | { action: 'attach'; leadId: string; matchedOn: 'email' | 'phone' };

/**
 * Spec A11. `candidates` = leads matching the normalised email or phone. The newest open lead
 * created within the window absorbs the repeat; otherwise (closed, or too old) a new lead is made.
 */
export function decideDuplicate(
  incoming: { emailNormalized: string | null; phoneE164: string | null },
  candidates: Pick<Lead, 'id' | 'status' | 'emailNormalized' | 'phoneE164' | 'createdAt'>[],
  windowDays: number,
  now: Date,
): DedupeDecision {
  const windowStart = now.getTime() - windowDays * 86_400_000;
  const match = candidates
    .map((c) => ({
      c,
      on:
        incoming.emailNormalized && c.emailNormalized === incoming.emailNormalized
          ? ('email' as const)
          : incoming.phoneE164 && c.phoneE164 === incoming.phoneE164
            ? ('phone' as const)
            : null,
    }))
    .filter((m) => m.on && OPEN_LEAD_STATUSES.includes(m.c.status) && m.c.createdAt.getTime() >= windowStart)
    .sort((a, b) => b.c.createdAt.getTime() - a.c.createdAt.getTime())[0];
  return match ? { action: 'attach', leadId: match.c.id, matchedOn: match.on! } : { action: 'create' };
}

export function assertLeadMove(lead: Pick<Lead, 'status' | 'reference'>, to: LeadStatus): void {
  if (!canMoveLead(lead.status, to))
    throw new DomainError(
      'INVALID_TRANSITION',
      `Lead ${lead.reference} is ${lead.status.replace('_', ' ')} and can't be marked ${to.replace('_', ' ')}`,
      { status: lead.status, to },
    );
}

/** The website's "Enquiry about" choice → a service slug, when it clearly names one. */
export function serviceSlugFor(label: string | null | undefined): string | null {
  if (!label) return null;
  if (/commercial/i.test(label)) return 'commercial';
  if (/repair|breakdown|fault/i.test(label)) return 'repairs';
  if (/servic|mainten/i.test(label)) return 'servicing';
  if (/install/i.test(label)) return 'installation';
  return null;
}
