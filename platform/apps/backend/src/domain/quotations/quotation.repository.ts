import type { QuotationChannel } from '@nxtgen/shared-types';
/**
 * Repository interfaces (ports owned by the domain). Implemented in infrastructure/repositories.
 * Every write that takes `expectedVersion` uses optimistic locking and returns a `Versioned` outcome.
 */
import type { QuotationStatus } from '@nxtgen/shared-types';
import type { Quotation, QuotationItem } from './quotation';
import { Versioned, ListResult, Paging } from '../shared/repository';

// ---------------------------------------------------------------------------
export interface QuotationFilter {
  q?: string;
  status?: QuotationStatus[];
  serviceId?: string;
  assignedTo?: string | 'unassigned';
  channel?: QuotationChannel[];
  from?: Date;
  to?: Date;
}

export type NewQuotation = Omit<
  Quotation,
  | 'id'
  | 'reference'
  | 'status'
  | 'totalMinor'
  | 'quotedAt'
  | 'decidedAt'
  | 'createdAt'
  | 'updatedAt'
  | 'version'
  | 'validUntil'
  | 'assignedTo'
  | 'channel'
> & { ipHash: string | null; userAgent: string | null; assignedTo?: string | null; channel?: QuotationChannel };

export type NewQuotationItem = Omit<QuotationItem, 'id'>;

export interface QuotationRepository {
  list(filter: QuotationFilter, paging: Paging): Promise<ListResult<Quotation>>;
  listByCursor(
    filter: QuotationFilter,
    cursor: { at: string; id: string } | undefined,
    limit: number,
  ): Promise<Quotation[]>;
  findById(id: string): Promise<(Quotation & { items: QuotationItem[] }) | null>;
  /** Pipeline view: every (non-deleted) quotation for a lead, newest first. */
  listByLead(leadId: string): Promise<Quotation[]>;
  create(q: NewQuotation, items: NewQuotationItem[]): Promise<Quotation>;
  /** Active team member (editor and up) who can be given quotations, or null. */
  findAssignable(userId: string): Promise<{ id: string; fullName: string } | null>;
  /** Round robin: the active editor-or-above who was least recently given a website quote. */
  nextRoundRobinAssignee(): Promise<{ id: string; fullName: string } | null>;
  update(
    id: string,
    expectedVersion: number,
    patch: Partial<
      Pick<
        Quotation,
        'status' | 'assignedTo' | 'validUntil' | 'quotedAt' | 'decidedAt' | 'subtotalMinor' | 'discountMinor' | 'leadId'
      >
    > & {
      deletedAt?: Date | null;
    },
  ): Promise<Versioned<Quotation>>;
  replaceItems(quotationId: string, items: NewQuotationItem[]): Promise<void>;
  countOpenByService(serviceId: string): Promise<number>;
  expireDue(today: string): Promise<string[]>;
  statusCounts(): Promise<Record<QuotationStatus, number>>;
}
