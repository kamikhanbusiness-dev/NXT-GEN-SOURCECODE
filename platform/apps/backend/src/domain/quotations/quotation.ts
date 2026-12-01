import { QUOTATION_TRANSITIONS, type QuotationChannel, type QuotationStatus } from '@nxtgen/shared-types';
import type { AnswerValue } from '@nxtgen/shared-types';
import { DomainError } from '../shared/domain-error';
import type { PricedLine } from '../services/pricing';

export interface QuotationItem {
  id: string;
  serviceId: string | null;
  pricingId: string | null;
  description: string;
  quantity: number;
  unit: string;
  unitAmountMinor: number;
  discountMinor: number;
  lineTotalMinor: number;
  snapshot: unknown;
  sortOrder: number;
}

export interface Quotation {
  id: string;
  reference: string;
  formId: string | null;
  formVersionId: string | null;
  leadId: string | null;
  serviceId: string | null;
  areaId: string | null;
  status: QuotationStatus;
  /** Where it came from: website_quote, quote_form, phone … */
  channel: QuotationChannel;
  customerName: string;
  email: string | null;
  phone: string | null;
  postcode: string | null;
  message: string;
  answers: Record<string, AnswerValue>;
  attachments: unknown[];
  currency: string;
  subtotalMinor: number;
  discountMinor: number;
  totalMinor: number;
  validUntil: string | null;
  assignedTo: string | null;
  attribution: Record<string, unknown>;
  submittedAt: Date;
  quotedAt: Date | null;
  decidedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

export interface StatusChange {
  status: QuotationStatus;
  quotedAt?: Date;
  decidedAt?: Date;
  validUntil?: string;
}

/**
 * BUSINESS-RULES #14: quotation state machine. Returns the column patch for the move.
 * `quoted` needs at least one item and a validity date.
 */
export function transitionQuotation(
  q: Pick<Quotation, 'status' | 'validUntil'>,
  to: QuotationStatus,
  ctx: { now: Date; itemCount: number; validityDays: number; validUntil?: string },
): StatusChange {
  if (q.status === to) throw new DomainError('INVALID_TRANSITION', `Quotation is already ${to}`);
  if (!QUOTATION_TRANSITIONS[q.status].includes(to)) {
    throw new DomainError('INVALID_TRANSITION', `Cannot move a quotation from ${q.status} to ${to}`, {
      from: q.status,
      to,
      allowed: QUOTATION_TRANSITIONS[q.status],
    });
  }
  const patch: StatusChange = { status: to };
  if (to === 'quoted') {
    if (ctx.itemCount === 0)
      throw new DomainError('INVALID_TRANSITION', 'Add at least one priced item before marking as quoted');
    patch.quotedAt = ctx.now;
    patch.validUntil =
      ctx.validUntil ??
      q.validUntil ??
      new Date(ctx.now.getTime() + ctx.validityDays * 86_400_000).toISOString().slice(0, 10);
    if (patch.validUntil < ctx.now.toISOString().slice(0, 10)) {
      throw new DomainError('VALIDATION_FAILED', 'validUntil must not be in the past');
    }
  }
  if (to === 'accepted' || to === 'rejected') patch.decidedAt = ctx.now;
  return patch;
}

export function totals(lines: Pick<PricedLine, 'unitAmountMinor' | 'quantity' | 'discountMinor'>[]) {
  const subtotal = lines.reduce((s, l) => s + Math.round(l.unitAmountMinor * l.quantity), 0);
  const discount = lines.reduce((s, l) => s + l.discountMinor, 0);
  return { subtotalMinor: subtotal, discountMinor: discount, totalMinor: Math.max(subtotal - discount, 0) };
}
