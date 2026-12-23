import { Injectable } from '@nestjs/common';
import { sql, type Selectable } from 'kysely';
import { businessToday, VISIT_STATUSES, type VisitStatus } from '@nxtgen/shared-types';
import type { DB } from '../database/db.types';
import type { ListResult, Paging, Versioned } from '../../../domain/shared/repository';
import type { Visit } from '../../../domain/visits/visit';
import type {
  Assignee,
  NewVisit,
  VisitFilter,
  VisitPatch,
  VisitRepository,
} from '../../../domain/visits/visit.repository';
import { Database } from '../database/database';
import { defined, likePattern, versionedUpdate } from './repository.helpers';

type Row = Selectable<DB['scheduled_visits']> & { assignee_name?: string | null };

const toVisit = (r: Row): Visit => ({
  id: r.id,
  reference: r.reference,
  sourceType: r.source_type,
  quotationId: r.quotation_id,
  leadId: r.lead_id,
  dueDate: r.due_date,
  dueTime: r.due_time ? r.due_time.slice(0, 5) : null,
  assignedTo: r.assigned_to,
  assigneeName: r.assignee_name ?? null,
  status: r.status,
  brief: r.brief,
  customerName: r.customer_name,
  phone: r.phone,
  email: r.email,
  addressLine: r.address_line,
  postcode: r.postcode,
  serviceId: r.service_id,
  serviceLabel: r.service_label,
  completionRemarks: r.completion_remarks,
  completedAt: r.completed_at,
  completedBy: r.completed_by,
  scheduledBy: r.scheduled_by,
  outcome: r.outcome,
  jobValuePence: r.job_value_pence,
  lostReason: r.lost_reason,
  outcomeNote: r.outcome_note,
  outcomeAt: r.outcome_at,
  outcomeBy: r.outcome_by,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  version: r.version,
});

const SORTS: Record<string, string> = {
  due_date: 'v.due_date',
  created_at: 'v.created_at',
  customer_name: 'v.customer_name',
};

@Injectable()
export class KyselyVisitRepository implements VisitRepository {
  constructor(private readonly database: Database) {}

  // RLS on scheduled_visits limits a worker to their own rows; admin_users limits them to themselves.
  private base() {
    return this.database.db
      .selectFrom('scheduled_visits as v')
      .leftJoin('admin_users as u', 'u.id', 'v.assigned_to')
      .selectAll('v')
      .select('u.full_name as assignee_name');
  }

  async create(v: NewVisit): Promise<Visit> {
    const row = await this.database.db
      .insertInto('scheduled_visits')
      .values({
        source_type: v.sourceType,
        quotation_id: v.quotationId,
        lead_id: v.leadId,
        due_date: v.dueDate,
        due_time: v.dueTime,
        assigned_to: v.assignedTo,
        brief: v.brief,
        customer_name: v.customerName,
        phone: v.phone,
        email: v.email,
        address_line: v.addressLine,
        postcode: v.postcode,
        service_id: v.serviceId,
        service_label: v.serviceLabel,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    return (await this.findById(row.id))!;
  }

  async findById(id: string): Promise<Visit | null> {
    const row = await this.base().where('v.id', '=', id).executeTakeFirst();
    return row ? toVisit(row) : null;
  }

  async findBySource(source: { quotationId: string } | { leadId: string }): Promise<Visit | null> {
    const row = await (
      'quotationId' in source
        ? this.base().where('v.quotation_id', '=', source.quotationId)
        : this.base().where('v.lead_id', '=', source.leadId)
    ).executeTakeFirst();
    return row ? toVisit(row) : null;
  }

  async list(filter: VisitFilter, paging: Paging): Promise<ListResult<Visit>> {
    let q = this.base();
    if (filter.status?.length) q = q.where('v.status', 'in', filter.status);
    if (filter.assignedTo) q = q.where('v.assigned_to', '=', filter.assignedTo);
    if (filter.from) q = q.where('v.due_date', '>=', filter.from);
    if (filter.to) q = q.where('v.due_date', '<=', filter.to);
    if (filter.overdueBefore) q = q.where('v.status', '=', 'scheduled').where('v.due_date', '<', filter.overdueBefore);
    if (filter.outcome?.length) {
      const picked = filter.outcome.filter((o) => o !== 'none');
      const none = filter.outcome.includes('none');
      q = q
        .where('v.status', '=', 'done')
        .where((eb) =>
          eb.or([
            ...(picked.length ? [eb('v.outcome', 'in', picked)] : []),
            ...(none ? [eb('v.outcome', 'is', null)] : []),
          ]),
        );
    }
    if (filter.q)
      q = q.where(
        sql<boolean>`(v.customer_name || ' ' || v.reference || ' ' || coalesce(v.postcode, '') || ' ' || coalesce(v.phone, '')) ilike ${likePattern(filter.q)}`,
      );
    const sort = SORTS[paging.sort] ?? 'v.due_date';
    const [rows, count] = await Promise.all([
      q
        .orderBy(sql.ref(sort), paging.dir)
        .orderBy(sql`v.due_time ${sql.raw(paging.dir)} nulls first`)
        .orderBy('v.id')
        .limit(paging.pageSize)
        .offset((paging.page - 1) * paging.pageSize)
        .execute(),
      q
        .clearSelect()
        .select((eb) => eb.fn.countAll<number>().as('n'))
        .executeTakeFirstOrThrow(),
    ]);
    return { items: rows.map(toVisit), total: Number(count.n) };
  }

  async update(id: string, expectedVersion: number, patch: VisitPatch): Promise<Versioned<Visit>> {
    const r = await versionedUpdate(
      this.database.db,
      'scheduled_visits',
      id,
      expectedVersion,
      defined({
        due_date: patch.dueDate,
        due_time: patch.dueTime,
        assigned_to: patch.assignedTo,
        brief: patch.brief,
        customer_name: patch.customerName,
        phone: patch.phone,
        email: patch.email,
        address_line: patch.addressLine,
        postcode: patch.postcode,
        status: patch.status,
        completion_remarks: patch.completionRemarks,
        outcome: patch.outcome,
        job_value_pence: patch.jobValuePence,
        lost_reason: patch.lostReason,
        outcome_note: patch.outcomeNote,
      }),
      (row: Row) => row.id,
    );
    // Re-read with the assignee's name.
    if (r.kind === 'not_found') return r;
    const current = (await this.findById(id))!;
    return r.kind === 'ok' ? { kind: 'ok', value: current } : { kind: 'conflict', current };
  }

  async assignees(): Promise<Assignee[]> {
    const rows = await this.database.db
      .selectFrom('admin_users')
      .select(['id', 'full_name', 'email', 'role_key'])
      .where('is_active', '=', true)
      .where('deleted_at', 'is', null)
      .where('role_key', 'in', ['worker', 'admin', 'super_admin'])
      .orderBy('full_name')
      .execute();
    return rows.map((r) => ({ id: r.id, fullName: r.full_name, email: r.email, roleKey: r.role_key }));
  }

  async countByStatus(assignedTo?: string) {
    const today = businessToday();
    let q = this.database.db
      .selectFrom('scheduled_visits')
      .select([
        'status',
        (eb) => eb.fn.countAll<number>().as('n'),
        sql<number>`count(*) filter (where status = 'scheduled' and due_date < ${today}::date)`.as('overdue'),
        sql<number>`count(*) filter (where status = 'scheduled' and due_date = ${today}::date)`.as('today'),
      ])
      .groupBy('status');
    if (assignedTo) q = q.where('assigned_to', '=', assignedTo);
    const rows = await q.execute();
    const out = {
      ...(Object.fromEntries(VISIT_STATUSES.map((s) => [s, 0])) as Record<VisitStatus, number>),
      overdue: 0,
      today: 0,
    };
    for (const r of rows) {
      out[r.status] = Number(r.n);
      out.overdue += Number(r.overdue);
      out.today += Number(r.today);
    }
    return out;
  }
}
