import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import { businessToday } from '@nxtgen/shared-types';
import type { DashboardReader } from '../../../application/ports/dashboard-reader.port';
import { Database } from '../database/database';

/** Owner dashboard: what needs attention in Sales today, plus reviews waiting for approval. */
@Injectable()
export class KyselyDashboardReader implements DashboardReader {
  constructor(private readonly database: Database) {}

  async metrics(now: Date) {
    const db = this.database.db;
    const today = businessToday(now);
    const weekAgo = new Date(now.getTime() - 7 * 86_400_000);
    const count = (n: { n: unknown } | undefined) => Number(n?.n ?? 0);
    const [newQuotes, quotesWeek, newLeads, leadsWeek, visitCounts, pendingReviews, recentQuotes, nextVisits, trend] =
      await Promise.all([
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
          .selectFrom('scheduled_visits')
          .select([
            sql<number>`count(*) filter (where status = 'scheduled' and due_date = ${today}::date)`.as('today'),
            sql<number>`count(*) filter (where status = 'scheduled' and due_date < ${today}::date)`.as('overdue'),
            sql<number>`count(*) filter (where status = 'scheduled' and due_date > ${today}::date and due_date <= ${today}::date + 7)`.as(
              'week',
            ),
          ])
          .executeTakeFirst(),
        db
          .selectFrom('reviews')
          .select((eb) => eb.fn.countAll().as('n'))
          .where('status', '=', 'pending')
          .where('is_spam', '=', false)
          .where('deleted_at', 'is', null)
          .executeTakeFirst(),
        db
          .selectFrom('quotations')
          .select(['id', 'reference', 'customer_name', 'status', 'postcode', 'submitted_at'])
          .where('deleted_at', 'is', null)
          .orderBy('submitted_at', 'desc')
          .limit(6)
          .execute(),
        db
          .selectFrom('scheduled_visits as v')
          .leftJoin('admin_users as u', 'u.id', 'v.assigned_to')
          .select(['v.id', 'v.reference', 'v.customer_name', 'v.postcode', 'v.due_date', 'v.due_time', 'u.full_name'])
          .where('v.status', '=', 'scheduled')
          .where('v.due_date', '<=', sql<string>`${today}::date + 7`)
          .orderBy('v.due_date')
          .orderBy(sql`v.due_time nulls first`)
          .limit(8)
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
      visitsToday: Number(visitCounts?.today ?? 0),
      visitsOverdue: Number(visitCounts?.overdue ?? 0),
      visitsNextWeek: Number(visitCounts?.week ?? 0),
      pendingReviews: count(pendingReviews),
      recentQuotations: recentQuotes.map((q) => ({
        id: q.id,
        reference: q.reference,
        customerName: q.customer_name,
        status: q.status,
        postcode: q.postcode,
        submittedAt: q.submitted_at,
      })),
      upcomingVisits: nextVisits.map((v) => ({
        id: v.id,
        reference: v.reference,
        customerName: v.customer_name,
        postcode: v.postcode,
        dueDate: v.due_date,
        dueTime: v.due_time ? v.due_time.slice(0, 5) : null,
        assigneeName: v.full_name,
        overdue: v.due_date < today,
      })),
      trend: trend.rows,
    };
  }
}
