/**
 * Repository interfaces (ports owned by the domain). Implemented in infrastructure/repositories.
 * Every write that takes `expectedVersion` uses optimistic locking and returns a `Versioned` outcome.
 */
import type { LeadSource, LeadStatus } from '@nxtgen/shared-types';
import type { Lead } from './lead';
import { Versioned, ListResult, Paging } from '../shared/repository';

// ---------------------------------------------------------------------------
export type NewLead = Omit<
  Lead,
  | 'id'
  | 'status'
  | 'score'
  | 'assignedTo'
  | 'submissionCount'
  | 'lastSubmittedAt'
  | 'lastContactedAt'
  | 'convertedQuotationId'
  | 'convertedAppointmentId'
  | 'lostReason'
  | 'createdAt'
  | 'updatedAt'
  | 'version'
> & { score: number; status?: LeadStatus };

export interface LeadFilter {
  q?: string;
  status?: LeadStatus[];
  source?: LeadSource;
  assignedTo?: string | 'unassigned';
  minScore?: number;
}

export interface LeadRepository {
  findDedupeCandidates(emailNormalized: string | null, phoneE164: string | null): Promise<Lead[]>;
  create(data: NewLead): Promise<Lead>;
  recordResubmission(
    id: string,
    patch: { attribution: Record<string, unknown>; message?: string; score: number },
  ): Promise<void>;
  findById(id: string): Promise<Lead | null>;
  list(filter: LeadFilter, paging: Paging): Promise<ListResult<Lead>>;
  update(
    id: string,
    expectedVersion: number,
    patch: Partial<
      Pick<
        Lead,
        | 'status'
        | 'assignedTo'
        | 'score'
        | 'lastContactedAt'
        | 'convertedQuotationId'
        | 'convertedAppointmentId'
        | 'fullName'
        | 'email'
        | 'phone'
        | 'postcode'
      >
    > & { lostReason?: string | null },
  ): Promise<Versioned<Lead>>;
  linkConversion(id: string, patch: { convertedQuotationId?: string; convertedAppointmentId?: string }): Promise<void>;
}
