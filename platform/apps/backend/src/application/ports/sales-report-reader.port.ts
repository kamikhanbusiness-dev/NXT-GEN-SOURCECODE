import type { VisitOutcome, VisitStatus } from '@nxtgen/shared-types';

/** One enquiry (quotation or lead) received in the period, with its visit if one was scheduled. */
export interface EnquiryOutcomeRow {
  kind: 'quotation' | 'lead';
  /** attribution.channel; 'manual' for leads added by staff */
  channel: string;
  postcode: string | null;
  visitStatus: VisitStatus | null;
  outcome: VisitOutcome | null;
  jobValuePence: number | null;
}

/** An active service area and the postcode districts it lists. */
export interface AreaPrefixes {
  name: string;
  prefixes: string[];
}

export interface SalesReportReader {
  /** Enquiries received between two London dates (inclusive), not deleted. */
  enquiries(from: string, to: string): Promise<EnquiryOutcomeRow[]>;
  areas(): Promise<AreaPrefixes[]>;
}
