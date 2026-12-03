import type { AnswerValue, QuotationStatus } from '@nxtgen/shared-types';
import { DomainError } from '../shared/domain-error';

/** A quotation request submitted on the website with the Owner's form (spec §2.3). */
export interface Quotation {
  id: string;
  reference: string;
  formId: string;
  formVersionId: string;
  status: QuotationStatus;
  customerName: string;
  email: string | null;
  phone: string | null;
  phoneE164: string | null;
  addressLine: string;
  postcode: string | null;
  serviceId: string | null;
  message: string;
  answers: Record<string, AnswerValue>;
  attachments: unknown[];
  attribution: Record<string, unknown>;
  submittedAt: Date;
  decidedAt: Date | null;
  decidedBy: string | null;
  rejectionRemarks: string | null;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

/** Schedule visit, Reject and Expire are only possible while a quotation is New (spec §3.1). */
export function assertReviewable(q: Pick<Quotation, 'status' | 'reference'>): void {
  if (q.status !== 'new')
    throw new DomainError('INVALID_TRANSITION', `Quotation ${q.reference} is already ${q.status.replace('_', ' ')}`, {
      status: q.status,
    });
}
