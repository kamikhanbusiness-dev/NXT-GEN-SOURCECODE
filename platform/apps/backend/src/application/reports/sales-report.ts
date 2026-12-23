import { postcodeDistrict } from '@nxtgen/shared-types';
import type { AreaPrefixes, EnquiryOutcomeRow } from '../ports/sales-report-reader.port';

export interface SalesFunnel {
  /** Quotations and leads received in the period */
  enquiries: number;
  /** ...of which a visit was booked */
  visits: number;
  /** ...and the visit is done */
  visitsDone: number;
  won: number;
  lost: number;
  /** Done visits marked "waiting on customer" */
  waiting: number;
  /** Done visits with no outcome recorded yet */
  unrecorded: number;
  /** Sum of the agreed prices of won jobs, pence */
  wonValuePence: number;
}

export interface SalesReport {
  from: string;
  to: string;
  totals: SalesFunnel;
  byChannel: (SalesFunnel & { channel: string })[];
  /** By postcode district; 'unknown' when there was no usable postcode */
  byDistrict: (SalesFunnel & { district: string; areas: string[] })[];
}

const empty = (): SalesFunnel => ({
  enquiries: 0,
  visits: 0,
  visitsDone: 0,
  won: 0,
  lost: 0,
  waiting: 0,
  unrecorded: 0,
  wonValuePence: 0,
});

function add(f: SalesFunnel, r: EnquiryOutcomeRow): void {
  f.enquiries += 1;
  if (!r.visitStatus) return;
  f.visits += 1;
  if (r.visitStatus !== 'done') return;
  f.visitsDone += 1;
  if (r.outcome === 'won') {
    f.won += 1;
    f.wonValuePence += r.jobValuePence ?? 0;
  } else if (r.outcome === 'lost') f.lost += 1;
  else if (r.outcome === 'no_decision') f.waiting += 1;
  else f.unrecorded += 1;
}

/** Most won value first, then most enquiries; 'unknown' always last. */
const order =
  <T extends SalesFunnel>(key: (x: T) => string) =>
  (a: T, b: T) =>
    Number(key(a) === 'unknown') - Number(key(b) === 'unknown') ||
    b.wonValuePence - a.wonValuePence ||
    b.won - a.won ||
    b.enquiries - a.enquiries ||
    key(a).localeCompare(key(b));

/**
 * Turns enquiries (and their visits) into a funnel per channel and per postcode district.
 * Grouped by enquiry date, so "won" counts jobs from enquiries received in the period,
 * whenever they were decided.
 */
export function buildSalesReport(
  rows: EnquiryOutcomeRow[],
  areas: AreaPrefixes[],
  range: { from: string; to: string },
): SalesReport {
  const totals = empty();
  const channels = new Map<string, SalesFunnel>();
  const districts = new Map<string, SalesFunnel>();
  for (const r of rows) {
    add(totals, r);
    const ch = r.channel || 'unknown';
    if (!channels.has(ch)) channels.set(ch, empty());
    add(channels.get(ch)!, r);
    const d = postcodeDistrict(r.postcode) ?? 'unknown';
    if (!districts.has(d)) districts.set(d, empty());
    add(districts.get(d)!, r);
  }
  const areaNames = (district: string) =>
    areas.filter((a) => a.prefixes.some((p) => p.toUpperCase() === district)).map((a) => a.name);
  return {
    ...range,
    totals,
    byChannel: [...channels].map(([channel, f]) => ({ channel, ...f })).sort(order((x) => x.channel)),
    byDistrict: [...districts]
      .map(([district, f]) => ({ district, areas: district === 'unknown' ? [] : areaNames(district), ...f }))
      .sort(order((x) => x.district)),
  };
}
