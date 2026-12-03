import type { LeadSource, LeadStatus, QuotationStatus, VisitStatus } from './enums';

/**
 * Sales workflow rules shared by the API and the admin portal (docs/SALES-REVAMP-SPEC.md §3).
 * The database enforces the same transitions (migration 20261203000012), so these helpers only
 * decide what the UI offers and give clearer errors before a write.
 */

export const QUOTATION_STATUS_LABEL: Record<QuotationStatus, string> = {
  new: 'New',
  scheduled: 'Visit scheduled',
  rejected: 'Rejected',
  expired: 'Expired',
};

export const LEAD_STATUS_LABEL: Record<LeadStatus, string> = {
  new: 'New',
  contacted: 'Contacted',
  visit_scheduled: 'Visit scheduled',
  not_interested: 'Not interested',
};

export const LEAD_SOURCE_LABEL: Record<LeadSource, string> = {
  contact_form: 'Contact form',
  callback: 'Call-back request',
  estimate_email: 'Emailed an estimate',
  manual: 'Added by staff',
};

export const VISIT_STATUS_LABEL: Record<VisitStatus, string> = {
  scheduled: 'Scheduled',
  done: 'Done',
};

/** Review actions on a quotation. All three are only available while it is New. */
export type QuotationAction = 'schedule' | 'reject' | 'expire';
export const quotationActions = (status: QuotationStatus): QuotationAction[] =>
  status === 'new' ? ['schedule', 'reject', 'expire'] : [];

/** Where a lead may go next. visit_scheduled and not_interested are final. */
export const LEAD_TRANSITIONS: Record<LeadStatus, readonly LeadStatus[]> = {
  new: ['contacted', 'visit_scheduled', 'not_interested'],
  contacted: ['visit_scheduled', 'not_interested'],
  visit_scheduled: [],
  not_interested: [],
};

export const canMoveLead = (from: LeadStatus, to: LeadStatus): boolean => LEAD_TRANSITIONS[from].includes(to);

/** Today's date (YYYY-MM-DD) in the business time zone. Visit due dates are London calendar dates. */
export function businessToday(now: Date = new Date(), timeZone = 'Europe/London'): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}

/** A scheduled visit whose due date has passed. "Overdue" is shown as a badge, never stored. */
export const isVisitOverdue = (v: { status: VisitStatus; dueDate: string }, today: string): boolean =>
  v.status === 'scheduled' && v.dueDate < today;
