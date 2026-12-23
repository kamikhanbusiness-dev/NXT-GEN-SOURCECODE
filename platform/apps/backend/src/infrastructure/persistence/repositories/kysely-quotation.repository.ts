import { Injectable } from '@nestjs/common';
import { sql, type Selectable } from 'kysely';
import { QUOTATION_STATUSES, type QuotationStatus } from '@nxtgen/shared-types';
import type { DB } from '../database/db.types';
import type { ListResult, Paging, Versioned } from '../../../domain/shared/repository';
import type {
  NewQuotation,
  QuotationFilter,
  QuotationRepository,
} from '../../../domain/quotations/quotation.repository';
import type { Quotation } from '../../../domain/quotations/quotation';
import { Database } from '../database/database';
import { defined, json, likePattern, versionedUpdate } from './repository.helpers';

const toQuotation = (r: Selectable<DB['quotations']>): Quotation => ({
  id: r.id,
  reference: r.reference,
  source: r.source as Quotation['source'],
  formId: r.form_id,
  formVersionId: r.form_version_id,
  status: r.status,
  customerName: r.customer_name,
  email: r.email,
  phone: r.phone,
  phoneE164: r.phone_e164,
  addressLine: r.address_line,
  postcode: r.postcode,
  serviceId: r.service_id,
  message: r.message,
  answers: (r.answers ?? {}) as Quotation['answers'],
  attachments: (r.attachments ?? []) as unknown[],
  attribution: (r.attribution ?? {}) as Record<string, unknown>,
  submittedAt: r.submitted_at,
  decidedAt: r.decided_at,
  decidedBy: r.decided_by,
  rejectionRemarks: r.rejection_remarks,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  version: r.version,
});

@Injectable()
export class KyselyQuotationRepository implements QuotationRepository {
  constructor(private readonly database: Database) {}

  private filtered(filter: QuotationFilter) {
    let q = this.database.db.selectFrom('quotations').where('deleted_at', 'is', null);
    if (filter.status?.length) q = q.where('status', 'in', filter.status);
    if (filter.serviceId) q = q.where('service_id', '=', filter.serviceId);
    if (filter.source) q = q.where('source', '=', filter.source);
    if (filter.channel) q = q.where(sql<boolean>`coalesce(attribution->>'channel', 'unknown') = ${filter.channel}`);
    if (filter.q) {
      // Uses the trigram index quotations_search_trgm.
      q = q.where(
        sql<boolean>`(customer_name || ' ' || coalesce(email::text, '') || ' ' || reference || ' ' || coalesce(postcode, '')) ilike ${likePattern(filter.q)}`,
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

  /** Keyset pagination on (submitted_at desc, id desc): stable under inserts. */
  async listByCursor(
    filter: QuotationFilter,
    cursor: { at: string; id: string } | undefined,
    limit: number,
  ): Promise<Quotation[]> {
    let q = this.filtered(filter).selectAll();
    if (cursor)
      q = q.where(sql<boolean>`(submitted_at, id) < (${new Date(cursor.at)}::timestamptz, ${cursor.id}::uuid)`);
    const rows = await q
      .orderBy('submitted_at', 'desc')
      .orderBy('id', 'desc')
      .limit(limit + 1)
      .execute();
    return rows.map(toQuotation);
  }

  async findById(id: string): Promise<Quotation | null> {
    const row = await this.database.db
      .selectFrom('quotations')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row ? toQuotation(row) : null;
  }

  async lock(id: string, expectedVersion: number): Promise<Versioned<Quotation>> {
    const row = await this.database.db
      .selectFrom('quotations')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .forUpdate()
      .executeTakeFirst();
    if (!row) return { kind: 'not_found' };
    return row.version === expectedVersion
      ? { kind: 'ok', value: toQuotation(row) }
      : { kind: 'conflict', current: toQuotation(row) };
  }

  async create(q: NewQuotation): Promise<Quotation> {
    const row = await this.database.db
      .insertInto('quotations')
      .values({
        source: q.source,
        form_id: q.formId,
        form_version_id: q.formVersionId,
        customer_name: q.customerName,
        email: q.email,
        phone: q.phone,
        phone_e164: q.phoneE164,
        address_line: q.addressLine,
        postcode: q.postcode,
        service_id: q.serviceId,
        message: q.message,
        answers: json(q.answers),
        attachments: json(q.attachments),
        attribution: json(q.attribution),
        ip_hash: q.ipHash,
        user_agent: q.userAgent,
        submitted_at: q.submittedAt,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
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
      defined({ status: patch.status, rejection_remarks: patch.rejectionRemarks, deleted_at: patch.deletedAt }),
      toQuotation,
    );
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
