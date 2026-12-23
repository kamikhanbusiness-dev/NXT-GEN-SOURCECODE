import { Injectable } from '@nestjs/common';
import { sql, type Selectable } from 'kysely';
import { LEAD_STATUSES, type LeadStatus } from '@nxtgen/shared-types';
import type { DB } from '../database/db.types';
import type { LeadFilter, LeadPatch, LeadRepository, NewLead } from '../../../domain/leads/lead.repository';
import type { ListResult, Paging, Versioned } from '../../../domain/shared/repository';
import type { Lead } from '../../../domain/leads/lead';
import { Database } from '../database/database';
import { defined, json, likePattern, versionedUpdate } from './repository.helpers';

const toLead = (r: Selectable<DB['leads']>): Lead => ({
  id: r.id,
  reference: r.reference,
  fullName: r.full_name,
  email: r.email,
  emailNormalized: r.email_normalized,
  phone: r.phone,
  phoneE164: r.phone_e164,
  postcode: r.postcode,
  message: r.message,
  serviceId: r.service_id,
  serviceLabel: r.service_label,
  source: r.source,
  status: r.status,
  notInterestedReason: r.not_interested_reason,
  attribution: (r.attribution ?? {}) as Record<string, unknown>,
  consentMarketing: r.consent_marketing,
  submissionCount: r.submission_count,
  lastSubmittedAt: r.last_submitted_at,
  lastContactedAt: r.last_contacted_at,
  closedAt: r.closed_at,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  version: r.version,
});

@Injectable()
export class KyselyLeadRepository implements LeadRepository {
  constructor(private readonly database: Database) {}

  async findDedupeCandidates(emailNormalized: string | null, phoneE164: string | null): Promise<Lead[]> {
    if (!emailNormalized && !phoneE164) return [];
    const rows = await this.database.db
      .selectFrom('leads')
      .selectAll()
      .where('deleted_at', 'is', null)
      .where((eb) =>
        eb.or([
          ...(emailNormalized ? [eb('email_normalized', '=', emailNormalized)] : []),
          ...(phoneE164 ? [eb('phone_e164', '=', phoneE164)] : []),
        ]),
      )
      .orderBy('created_at', 'desc')
      .limit(20)
      .execute();
    return rows.map(toLead);
  }

  async create(d: NewLead): Promise<Lead> {
    const row = await this.database.db
      .insertInto('leads')
      .values({
        full_name: d.fullName,
        email: d.email,
        email_normalized: d.emailNormalized,
        phone: d.phone,
        phone_e164: d.phoneE164,
        postcode: d.postcode,
        message: d.message,
        service_id: d.serviceId,
        service_label: d.serviceLabel,
        source: d.source,
        attribution: json(d.attribution),
        consent_marketing: d.consentMarketing,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toLead(row);
  }

  async recordResubmission(id: string, patch: { attribution: Record<string, unknown>; message?: string }) {
    await this.database.db
      .updateTable('leads')
      .set({
        submission_count: sql`submission_count + 1`,
        last_submitted_at: new Date(),
        // First touch wins: a repeat enquiry only fills keys the lead doesn't have yet.
        attribution: sql`${json(patch.attribution)}::jsonb || attribution`,
        ...(patch.message ? { message: patch.message } : {}),
      })
      .where('id', '=', id)
      .execute();
  }

  async findById(id: string): Promise<Lead | null> {
    const row = await this.database.db
      .selectFrom('leads')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row ? toLead(row) : null;
  }

  async list(filter: LeadFilter, paging: Paging): Promise<ListResult<Lead>> {
    let q = this.database.db.selectFrom('leads').where('deleted_at', 'is', null);
    if (filter.status?.length) q = q.where('status', 'in', filter.status);
    if (filter.source) q = q.where('source', '=', filter.source);
    if (filter.channel) q = q.where(sql<boolean>`coalesce(attribution->>'channel', 'unknown') = ${filter.channel}`);
    if (filter.q)
      q = q.where(
        sql<boolean>`(full_name || ' ' || coalesce(email::text, '') || ' ' || coalesce(phone, '') || ' ' || reference) ilike ${likePattern(filter.q)}`,
      );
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
    return { items: rows.map(toLead), total: Number(count.n) };
  }

  async lock(id: string, expectedVersion: number): Promise<Versioned<Lead>> {
    const row = await this.database.db
      .selectFrom('leads')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .forUpdate()
      .executeTakeFirst();
    if (!row) return { kind: 'not_found' };
    return row.version === expectedVersion
      ? { kind: 'ok', value: toLead(row) }
      : { kind: 'conflict', current: toLead(row) };
  }

  update(id: string, expectedVersion: number, patch: LeadPatch): Promise<Versioned<Lead>> {
    return versionedUpdate(
      this.database.db,
      'leads',
      id,
      expectedVersion,
      defined({
        full_name: patch.fullName,
        email: patch.email,
        email_normalized: patch.emailNormalized,
        phone: patch.phone,
        phone_e164: patch.phoneE164,
        postcode: patch.postcode,
        service_id: patch.serviceId,
        service_label: patch.serviceLabel,
        status: patch.status,
        not_interested_reason: patch.notInterestedReason,
        last_contacted_at: patch.lastContactedAt,
        deleted_at: patch.deletedAt,
      }),
      toLead,
    );
  }

  async touchContacted(id: string, at: Date): Promise<void> {
    // No version check: a logged call never conflicts with someone else's edit (the row trigger still bumps version).
    await this.database.db.updateTable('leads').set({ last_contacted_at: at }).where('id', '=', id).execute();
  }

  async statusCounts(): Promise<Record<LeadStatus, number>> {
    const rows = await this.database.db
      .selectFrom('leads')
      .select(['status', (eb) => eb.fn.countAll<number>().as('n')])
      .where('deleted_at', 'is', null)
      .groupBy('status')
      .execute();
    const out = Object.fromEntries(LEAD_STATUSES.map((s) => [s, 0])) as Record<LeadStatus, number>;
    for (const r of rows) out[r.status] = Number(r.n);
    return out;
  }
}
