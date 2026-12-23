import type { LostReason, VisitOutcome, VisitSource, VisitStatus } from '@nxtgen/shared-types';
import { DomainError } from '../shared/domain-error';

/** A site visit scheduled from a quotation or a lead and assigned to a Worker or Owner (spec §2.5). */
export interface Visit {
  id: string;
  reference: string;
  sourceType: VisitSource;
  quotationId: string | null;
  leadId: string | null;
  /** YYYY-MM-DD, a London calendar date */
  dueDate: string;
  /** HH:MM, optional */
  dueTime: string | null;
  assignedTo: string;
  assigneeName: string | null;
  status: VisitStatus;
  brief: string;
  customerName: string;
  phone: string | null;
  email: string | null;
  addressLine: string;
  postcode: string | null;
  serviceId: string | null;
  serviceLabel: string;
  completionRemarks: string | null;
  completedAt: Date | null;
  completedBy: string | null;
  scheduledBy: string | null;
  /** What the customer decided (done visits only). null = not recorded yet. */
  outcome: VisitOutcome | null;
  /** Agreed price in pence, when won */
  jobValuePence: number | null;
  lostReason: LostReason | null;
  outcomeNote: string;
  outcomeAt: Date | null;
  outcomeBy: string | null;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

export const sourceIdOf = (v: Pick<Visit, 'quotationId' | 'leadId'>): string => (v.quotationId ?? v.leadId)!;

export function assertVisitOpen(v: Pick<Visit, 'status' | 'reference'>): void {
  if (v.status !== 'scheduled')
    throw new DomainError('INVALID_TRANSITION', `Visit ${v.reference} is done and can't be changed`);
}

/** Due dates are London calendar dates; nobody schedules into the past. */
export function assertDueDate(dueDate: string, today: string): void {
  if (dueDate < today)
    throw new DomainError('VALIDATION_FAILED', "The visit date can't be in the past", {
      fields: { dueDate: ['Pick today or a later date'] },
    });
}
