import type { AttributionChannel, LeadSource, LeadStatus } from '@nxtgen/shared-types';
import type { Lead } from './lead';
import type { ListResult, Paging, Versioned } from '../shared/repository';

export type NewLead = Pick<
  Lead,
  | 'fullName'
  | 'email'
  | 'emailNormalized'
  | 'phone'
  | 'phoneE164'
  | 'postcode'
  | 'message'
  | 'serviceId'
  | 'serviceLabel'
  | 'source'
  | 'attribution'
  | 'consentMarketing'
>;

export interface LeadFilter {
  q?: string;
  status?: LeadStatus[];
  source?: LeadSource;
  /** Where the enquiry came from (attribution channel); 'unknown' also matches records saved before channels existed */
  channel?: AttributionChannel;
}

export type LeadPatch = Partial<
  Pick<
    Lead,
    | 'fullName'
    | 'email'
    | 'emailNormalized'
    | 'phone'
    | 'phoneE164'
    | 'postcode'
    | 'serviceId'
    | 'serviceLabel'
    | 'status'
    | 'notInterestedReason'
    | 'lastContactedAt'
  >
> & { deletedAt?: Date };

export interface LeadRepository {
  findDedupeCandidates(emailNormalized: string | null, phoneE164: string | null): Promise<Lead[]>;
  create(data: NewLead): Promise<Lead>;
  /** A repeat enquiry joins the open lead: counts it and keeps the newest message and attribution. */
  recordResubmission(id: string, patch: { attribution: Record<string, unknown>; message?: string }): Promise<void>;
  findById(id: string): Promise<Lead | null>;
  list(filter: LeadFilter, paging: Paging): Promise<ListResult<Lead>>;
  /** Row lock + version check, so two people can't act on the same lead at once. */
  lock(id: string, expectedVersion: number): Promise<Versioned<Lead>>;
  update(id: string, expectedVersion: number, patch: LeadPatch): Promise<Versioned<Lead>>;
  /** A logged call or email: stamps last_contacted_at without a version check. */
  touchContacted(id: string, at: Date): Promise<void>;
  statusCounts(): Promise<Record<LeadStatus, number>>;
}
