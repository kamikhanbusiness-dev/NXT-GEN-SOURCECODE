import type { AttributionChannel, QuotationSource, QuotationStatus } from '@nxtgen/shared-types';
import type { Quotation } from './quotation';
import type { ListResult, Paging, Versioned } from '../shared/repository';

export interface QuotationFilter {
  q?: string;
  status?: QuotationStatus[];
  serviceId?: string;
  source?: QuotationSource;
  /** Where the enquiry came from (attribution channel); 'unknown' also matches records saved before channels existed */
  channel?: AttributionChannel;
}

export type NewQuotation = Pick<
  Quotation,
  | 'source'
  | 'formId'
  | 'formVersionId'
  | 'customerName'
  | 'email'
  | 'phone'
  | 'phoneE164'
  | 'addressLine'
  | 'postcode'
  | 'serviceId'
  | 'message'
  | 'answers'
  | 'attachments'
  | 'attribution'
  | 'submittedAt'
> & { ipHash: string | null; userAgent: string | null };

export interface QuotationRepository {
  list(filter: QuotationFilter, paging: Paging): Promise<ListResult<Quotation>>;
  listByCursor(
    filter: QuotationFilter,
    cursor: { at: string; id: string } | undefined,
    limit: number,
  ): Promise<Quotation[]>;
  findById(id: string): Promise<Quotation | null>;
  /** Row lock + version check, so two people can't act on the same quotation at once. */
  lock(id: string, expectedVersion: number): Promise<Versioned<Quotation>>;
  create(q: NewQuotation): Promise<Quotation>;
  update(
    id: string,
    expectedVersion: number,
    patch: { status?: QuotationStatus; rejectionRemarks?: string; deletedAt?: Date },
  ): Promise<Versioned<Quotation>>;
  statusCounts(): Promise<Record<QuotationStatus, number>>;
}
