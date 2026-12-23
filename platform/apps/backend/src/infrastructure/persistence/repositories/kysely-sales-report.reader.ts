import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import type {
  AreaPrefixes,
  EnquiryOutcomeRow,
  SalesReportReader,
} from '../../../application/ports/sales-report-reader.port';
import { Database } from '../database/database';

/** London calendar dates → the instants that bound them. */
const startOf = (date: string) => sql<Date>`(${date}::date)::timestamp at time zone 'Europe/London'`;
const endOf = (date: string) => sql<Date>`(${date}::date + 1)::timestamp at time zone 'Europe/London'`;

/** Owner sales report: every enquiry in a period with its visit outcome. */
@Injectable()
export class KyselySalesReportReader implements SalesReportReader {
  constructor(private readonly database: Database) {}

  async enquiries(from: string, to: string): Promise<EnquiryOutcomeRow[]> {
    const db = this.database.db;
    const [quotes, leads] = await Promise.all([
      db
        .selectFrom('quotations as q')
        .leftJoin('scheduled_visits as v', 'v.quotation_id', 'q.id')
        .select([
          sql<string>`coalesce(q.attribution->>'channel', 'unknown')`.as('channel'),
          'q.postcode',
          'v.status',
          'v.outcome',
          'v.job_value_pence',
        ])
        .where('q.deleted_at', 'is', null)
        .where('q.submitted_at', '>=', startOf(from))
        .where('q.submitted_at', '<', endOf(to))
        .execute(),
      db
        .selectFrom('leads as l')
        .leftJoin('scheduled_visits as v', 'v.lead_id', 'l.id')
        .select([
          sql<string>`case when l.source = 'manual' then 'manual' else coalesce(l.attribution->>'channel', 'unknown') end`.as(
            'channel',
          ),
          'l.postcode',
          'v.status',
          'v.outcome',
          'v.job_value_pence',
        ])
        .where('l.deleted_at', 'is', null)
        .where('l.created_at', '>=', startOf(from))
        .where('l.created_at', '<', endOf(to))
        .execute(),
    ]);
    const map = (kind: EnquiryOutcomeRow['kind']) => (r: (typeof quotes)[number]) => ({
      kind,
      channel: r.channel,
      postcode: r.postcode,
      visitStatus: r.status,
      outcome: r.outcome,
      jobValuePence: r.job_value_pence,
    });
    return [...quotes.map(map('quotation')), ...leads.map(map('lead'))];
  }

  async areas(): Promise<AreaPrefixes[]> {
    const rows = await this.database.db
      .selectFrom('service_areas')
      .select(['name', 'postcode_prefixes'])
      .where('is_active', '=', true)
      .where('deleted_at', 'is', null)
      .orderBy('sort_order')
      .orderBy('name')
      .execute();
    return rows.map((r) => ({ name: r.name, prefixes: r.postcode_prefixes }));
  }
}
