import { Injectable } from '@nestjs/common';
import type { Selectable } from 'kysely';
import type { DB } from '../database/db.types';
import type { PriceUnit } from '@nxtgen/shared-types';
import { sql } from 'kysely';
import { QUOTATION_STATUSES, type QuotationStatus } from '@nxtgen/shared-types';
import type { ListResult, Paging, Versioned } from '../../../domain/shared/repository';
import type {
  NewQuotation,
  NewQuotationItem,
  QuotationFilter,
  QuotationRepository,
} from '../../../domain/quotations/quotation.repository';
import type { Quotation, QuotationItem } from '../../../domain/quotations/quotation';
import { Database } from '../database/database';
import { defined, json, likePattern, versionedUpdate } from './repository.helpers';

const toQuotation = (r: Selectable<DB['quotations']>): Quotation => ({
  id: r.id,
  reference: r.reference,
  formId: r.form_id,
  formVersionId: r.form_version_id,
  leadId: r.lead_id,
  serviceId: r.service_id,
  areaId: r.area_id,
  status: r.status,
  channel: r.channel as Quotation['channel'],
  customerName: r.customer_name,
  email: r.email,
  phone: r.phone,
  postcode: r.postcode,
  message: r.message,
  answers: (r.answers ?? {}) as Quotation['answers'],
  attachments: (r.attachments ?? []) as unknown[],
  currency: r.currency,
  subtotalMinor: Number(r.subtotal_minor),
  discountMinor: Number(r.discount_minor),
  totalMinor: Number(r.total_minor),
  validUntil: r.valid_until,
  assignedTo: r.assigned_to,
  attribution: (r.attribution ?? {}) as Record<string, unknown>,
  submittedAt: r.submitted_at,
  quotedAt: r.quoted_at,
  decidedAt: r.decided_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  version: r.version,
});

const toItem = (r: Selectable<DB['quotation_items']>): QuotationItem => ({
  id: r.id,
  serviceId: r.service_id,
  pricingId: r.pricing_id,
  description: r.description,
  quantity: Number(r.quantity),
  unit: r.unit,
  unitAmountMinor: Number(r.unit_amount_minor),
  discountMinor: Number(r.discount_minor),
  lineTotalMinor: Number(r.line_total_minor),
  snapshot: r.snapshot,
  sortOrder: r.sort_order,
});

const itemRow = (quotationId: string, i: NewQuotationItem) => ({
  quotation_id: quotationId,
  service_id: i.serviceId,
  pricing_id: i.pricingId,
  description: i.description,
  quantity: i.quantity,
  unit: i.unit as PriceUnit,
  unit_amount_minor: i.unitAmountMinor,
  discount_minor: i.discountMinor,
  line_total_minor: i.lineTotalMinor,
  snapshot: json(i.snapshot),
  sort_order: i.sortOrder,
});

@Injectable()
export class KyselyQuotationRepository implements QuotationRepository {
  constructor(private readonly database: Database) {}

  private filtered(filter: QuotationFilter) {
    let q = this.database.db.selectFrom('quotations').where('deleted_at', 'is', null);
    if (filter.status?.length) q = q.where('status', 'in', filter.status);
    if (filter.serviceId) q = q.where('service_id', '=', filter.serviceId);
    if (filter.assignedTo === 'unassigned') q = q.where('assigned_to', 'is', null);
    else if (filter.assignedTo) q = q.where('assigned_to', '=', filter.assignedTo);
    if (filter.channel?.length) q = q.where('channel', 'in', filter.channel);
    if (filter.from) q = q.where('submitted_at', '>=', filter.from);
    if (filter.to) q = q.where('submitted_at', '<', filter.to);
    if (filter.q) {
      // Uses the trigram index quotations_search_trgm.
      q = q.where(
        sql<boolean>`(customer_name || ' ' || coalesce(email::text, '') || ' ' || reference) ilike ${likePattern(filter.q)}`,
      );
    }
    return q;
  }

  async list(filter: QuotationFilter, paging: Paging): Promise<ListResult<Quotation>> {
    const q = this.filtered(filter);
    const [rows, count] = await Promise.all([
      q
        .selectAll()
        .orderBy(sql.ref(paging.sort), paging.dir)
        .orderBy('id', 'desc')
        .limit(paging.pageSize)
        .offset((paging.page - 1) * paging.pageSize)
        .execute(),
      q.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
    ]);
    return { items: rows.map(toQuotation), total: Number(count.n) };
  }

  /** Keyset pagination on (submitted_at desc, id desc): stable under inserts, O(1) per page. */
  async listByCursor(
    filter: QuotationFilter,
    cursor: { at: string; id: string } | undefined,
    limit: number,
  ): Promise<Quotation[]> {
    let q = this.filtered(filter).selectAll();
    if (cursor) {
      q = q.where(sql<boolean>`(submitted_at, id) < (${new Date(cursor.at)}::timestamptz, ${cursor.id}::uuid)`);
    }
    const rows = await q
      .orderBy('submitted_at', 'desc')
      .orderBy('id', 'desc')
      .limit(limit + 1)
      .execute();
    return rows.map(toQuotation);
  }

  async listByLead(leadId: string): Promise<Quotation[]> {
    const rows = await this.database.db
      .selectFrom('quotations')
      .selectAll()
      .where('lead_id', '=', leadId)
      .where('deleted_at', 'is', null)
      .orderBy('submitted_at', 'desc')
      .limit(100)
      .execute();
    return rows.map(toQuotation);
  }

  async findById(id: string): Promise<(Quotation & { items: QuotationItem[] }) | null> {
    const row = await this.database.db
      .selectFrom('quotations')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    if (!row) return null;
    const items = await this.database.db
      .selectFrom('quotation_items')
      .selectAll()
      .where('quotation_id', '=', id)
      .orderBy('sort_order')
      .execute();
    return { ...toQuotation(row), items: items.map(toItem) };
  }

  async findAssignable(userId: string): Promise<{ id: string; fullName: string } | null> {
    const r = await this.database.db
      .selectFrom('admin_users')
      .select(['id', 'full_name'])
      .where('id', '=', userId)
      .where('is_active', '=', true)
      .where('deleted_at', 'is', null)
      .where('role_key', 'in', ['editor', 'admin', 'super_admin'])
      .executeTakeFirst();
    return r ? { id: r.id, fullName: r.full_name } : null;
  }

  async nextRoundRobinAssignee(): Promise<{ id: string; fullName: string } | null> {
    const r = await sql<{ id: string; full_name: string }>`
      select u.id, u.full_name
        from admin_users u
        left join lateral (
          select max(q.submitted_at) as last_at from quotations q
           where q.assigned_to = u.id and q.channel = 'website_quote' and q.deleted_at is null
        ) x on true
       where u.is_active and u.deleted_at is null and u.role_key in ('editor', 'admin', 'super_admin')
       order by x.last_at asc nulls first, u.created_at asc, u.id asc
       limit 1`.execute(this.database.db);
    const row = r.rows[0];
    return row ? { id: row.id, fullName: row.full_name } : null;
  }

  async create(q: NewQuotation, items: NewQuotationItem[]): Promise<Quotation> {
    const row = await this.database.db
      .insertInto('quotations')
      .values({
        form_id: q.formId,
        form_version_id: q.formVersionId,
        lead_id: q.leadId,
        service_id: q.serviceId,
        area_id: q.areaId,
        customer_name: q.customerName,
        email: q.email,
        phone: q.phone,
        postcode: q.postcode,
        message: q.message,
        answers: json(q.answers),
        attachments: json(q.attachments),
        currency: q.currency,
        subtotal_minor: q.subtotalMinor,
        discount_minor: q.discountMinor,
        attribution: json(q.attribution),
        ip_hash: q.ipHash,
        user_agent: q.userAgent,
        submitted_at: q.submittedAt,
        channel: q.channel ?? 'quote_form',
        assigned_to: q.assignedTo ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    if (items.length)
      await this.database.db
        .insertInto('quotation_items')
        .values(items.map((i) => itemRow(row.id, i)))
        .execute();
    return toQuotation(row);
  }

  update(
    id: string,
    expectedVersion: number,
    patch: Parameters<QuotationRepository['update']>[2],
  ): Promise<Versioned<Quotation>> {
    return versionedUpdate(
      this.database.db,
      'quotations',
      id,
      expectedVersion,
      defined({
        status: patch.status,
        assigned_to: patch.assignedTo,
        valid_until: patch.validUntil,
        quoted_at: patch.quotedAt,
        decided_at: patch.decidedAt,
        subtotal_minor: patch.subtotalMinor,
        discount_minor: patch.discountMinor,
        lead_id: patch.leadId,
        deleted_at: patch.deletedAt,
      }),
      toQuotation,
    );
  }

  async replaceItems(quotationId: string, items: NewQuotationItem[]): Promise<void> {
    await this.database.db.deleteFrom('quotation_items').where('quotation_id', '=', quotationId).execute();
    if (items.length)
      await this.database.db
        .insertInto('quotation_items')
        .values(items.map((i) => itemRow(quotationId, i)))
        .execute();
  }

  async countOpenByService(serviceId: string): Promise<number> {
    const r = await this.database.db
      .selectFrom('quotations')
      .select((eb) => eb.fn.countAll<number>().as('n'))
      .where('service_id', '=', serviceId)
      .where('status', 'in', ['new', 'in_review', 'quoted'])
      .where('deleted_at', 'is', null)
      .executeTakeFirstOrThrow();
    return Number(r.n);
  }

  async expireDue(today: string): Promise<string[]> {
    const rows = await this.database.db
      .updateTable('quotations')
      .set({ status: 'expired' })
      .where('status', 'in', ['new', 'in_review', 'quoted'])
      .where('valid_until', '<', today)
      .where('deleted_at', 'is', null)
      .returning('id')
      .execute();
    return rows.map((r) => r.id);
  }

  async statusCounts(): Promise<Record<QuotationStatus, number>> {
    const rows = await this.database.db
      .selectFrom('quotations')
      .select(['status', (eb) => eb.fn.countAll<number>().as('n')])
      .where('deleted_at', 'is', null)
      .groupBy('status')
      .execute();
    const out = Object.fromEntries(QUOTATION_STATUSES.map((s) => [s, 0])) as Record<QuotationStatus, number>;
    for (const r of rows) out[r.status] = Number(r.n);
    return out;
  }
}
