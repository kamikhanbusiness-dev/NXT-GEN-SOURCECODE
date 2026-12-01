import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import type { DashboardReader } from '../../../application/ports/dashboard-reader.port';
import { Database } from '../database/database';

// ---------------------------------------------------------------------------

@Injectable()
export class KyselyDashboardReader implements DashboardReader {
  constructor(private readonly database: Database) {}

  async metrics(now: Date) {
    const db = this.database.db;
    const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
    const inAWeek = new Date(now.getTime() + 7 * 86_400_000);
    const count = (n: { n: unknown } | undefined) => Number(n?.n ?? 0);
    const [
      newQuotes,
      quotesWeek,
      newLeads,
      leadsWeek,
      upcoming,
      pendingReviews,
      pipeline,
      recentQuotes,
      nextAppointments,
      trend,
    ] = await Promise.all([
      db
        .selectFrom('quotations')
        .select((eb) => eb.fn.countAll().as('n'))
        .where('status', '=', 'new')
        .where('deleted_at', 'is', null)
        .executeTakeFirst(),
      db
        .selectFrom('quotations')
        .select((eb) => eb.fn.countAll().as('n'))
        .where('submitted_at', '>=', weekAgo)
        .where('deleted_at', 'is', null)
        .executeTakeFirst(),
      db
        .selectFrom('leads')
        .select((eb) => eb.fn.countAll().as('n'))
        .where('status', '=', 'new')
        .where('deleted_at', 'is', null)
        .executeTakeFirst(),
      db
        .selectFrom('leads')
        .select((eb) => eb.fn.countAll().as('n'))
        .where('created_at', '>=', weekAgo)
        .where('deleted_at', 'is', null)
        .executeTakeFirst(),
      db
        .selectFrom('appointments')
        .select((eb) => eb.fn.countAll().as('n'))
        .where('status', 'in', ['pending', 'confirmed'])
        .where('starts_at', '>=', now)
        .where('starts_at', '<', inAWeek)
        .executeTakeFirst(),
      db
        .selectFrom('reviews')
        .select((eb) => eb.fn.countAll().as('n'))
        .where('status', '=', 'pending')
        .where('is_spam', '=', false)
        .where('deleted_at', 'is', null)
        .executeTakeFirst(),
      db
        .selectFrom('leads')
        .select(['status', (eb) => eb.fn.countAll().as('n')])
        .where('deleted_at', 'is', null)
        .groupBy('status')
        .execute(),
      db
        .selectFrom('quotations')
        .select(['id', 'reference', 'customer_name', 'status', 'total_minor', 'currency', 'submitted_at'])
        .where('deleted_at', 'is', null)
        .orderBy('submitted_at', 'desc')
        .limit(6)
        .execute(),
      db
        .selectFrom('appointments')
        .select(['id', 'reference', 'customer_name', 'starts_at', 'status'])
        .where('status', 'in', ['pending', 'confirmed'])
        .where('starts_at', '>=', now)
        .orderBy('starts_at')
        .limit(6)
        .execute(),
      sql<{ day: string; quotations: number; leads: number }>`
        select to_char(d, 'YYYY-MM-DD') as day,
               (select count(*) from quotations q where q.deleted_at is null and q.submitted_at >= d and q.submitted_at < d + interval '1 day')::int as quotations,
               (select count(*) from leads l where l.deleted_at is null and l.created_at >= d and l.created_at < d + interval '1 day')::int as leads
          from generate_series(date_trunc('day', ${now}::timestamptz) - interval '29 days', date_trunc('day', ${now}::timestamptz), interval '1 day') d
         order by d`.execute(db),
    ]);
    return {
      newQuotations: count(newQuotes),
      quotationsThisWeek: count(quotesWeek),
      newLeads: count(newLeads),
      leadsThisWeek: count(leadsWeek),
      upcomingAppointments: count(upcoming),
      pendingReviews: count(pendingReviews),
      leadPipeline: Object.fromEntries(pipeline.map((p) => [p.status, Number(p.n)])),
      recentQuotations: recentQuotes.map((q) => ({
        id: q.id,
        reference: q.reference,
        customerName: q.customer_name,
        status: q.status,
        totalMinor: Number(q.total_minor),
        currency: q.currency,
        submittedAt: q.submitted_at,
      })),
      nextAppointments: nextAppointments.map((a) => ({
        id: a.id,
        reference: a.reference,
        customerName: a.customer_name,
        startsAt: a.starts_at,
        status: a.status,
      })),
      trend: trend.rows,
    };
  }
}
