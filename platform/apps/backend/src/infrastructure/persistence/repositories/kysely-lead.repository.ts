import { Injectable } from '@nestjs/common';
import type { Selectable, Updateable } from 'kysely';
import type { DB } from '../database/db.types';
import { sql } from 'kysely';
import type { LeadFilter, LeadRepository, NewLead } from '../../../domain/leads/lead.repository';
import type { ListResult, Paging, Versioned } from '../../../domain/shared/repository';
import type { Lead } from '../../../domain/leads/lead';
import { Database } from '../database/database';
import { defined, json, likePattern, versionedUpdate } from './repository.helpers';

const toLead = (r: Selectable<DB['leads']>): Lead => ({
  id: r.id,
  fullName: r.full_name,
  email: r.email,
  emailNormalized: r.email_normalized,
  phone: r.phone,
  phoneE164: r.phone_e164,
  postcode: r.postcode,
  message: r.message,
  source: r.source,
  attribution: (r.attribution ?? {}) as Record<string, unknown>,
  status: r.status,
  score: r.score,
  assignedTo: r.assigned_to,
  duplicateOfId: r.duplicate_of_id,
  serviceId: r.service_id,
  areaId: r.area_id,
  submissionCount: r.submission_count,
  lastSubmittedAt: r.last_submitted_at,
  lastContactedAt: r.last_contacted_at,
  lostReason: r.lost_reason,
  convertedQuotationId: r.converted_quotation_id,
  convertedAppointmentId: r.converted_appointment_id,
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
      .where((eb) => {
        const ors = [];
        if (emailNormalized) ors.push(eb('email_normalized', '=', emailNormalized));
        if (phoneE164) ors.push(eb('phone_e164', '=', phoneE164));
        return eb.or(ors);
      })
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
        source: d.source,
        attribution: json(d.attribution),
        status: d.status ?? 'new',
        score: d.score,
        duplicate_of_id: d.duplicateOfId,
        service_id: d.serviceId,
        area_id: d.areaId,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toLead(row);
  }

  async recordResubmission(
    id: string,
    patch: { attribution: Record<string, unknown>; message?: string; score: number },
  ): Promise<void> {
    await this.database.db
      .updateTable('leads')
      .set({
        submission_count: sql`submission_count + 1`,
        last_submitted_at: new Date(),
        attribution: sql`attribution || ${json(patch.attribution)}::jsonb`,
        score: sql`greatest(score, ${patch.score})`,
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
    if (filter.assignedTo === 'unassigned') q = q.where('assigned_to', 'is', null);
    else if (filter.assignedTo) q = q.where('assigned_to', '=', filter.assignedTo);
    if (filter.minScore !== undefined) q = q.where('score', '>=', filter.minScore);
    if (filter.q) {
      const p = likePattern(filter.q);
      q = q.where((eb) =>
        eb.or([eb('full_name', 'ilike', p), eb(sql`email::text`, 'ilike', p), eb('phone', 'ilike', p)]),
      );
    }
    const [rows, count] = await Promise.all([
      q
        .selectAll()
        .orderBy(sql.ref(paging.sort), paging.dir)
        .orderBy('id')
        .limit(paging.pageSize)
        .offset((paging.page - 1) * paging.pageSize)
        .execute(),
      q.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
    ]);
    return { items: rows.map(toLead), total: Number(count.n) };
  }

  update(
    id: string,
    expectedVersion: number,
    patch: Parameters<LeadRepository['update']>[2],
  ): Promise<Versioned<Lead>> {
    return versionedUpdate(
      this.database.db,
      'leads',
      id,
      expectedVersion,
      defined({
        status: patch.status,
        assigned_to: patch.assignedTo,
        score: patch.score,
        last_contacted_at: patch.lastContactedAt,
        converted_quotation_id: patch.convertedQuotationId,
        converted_appointment_id: patch.convertedAppointmentId,
        full_name: patch.fullName,
        email: patch.email,
        phone: patch.phone,
        postcode: patch.postcode,
        lost_reason: patch.lostReason,
      }),
      toLead,
    );
  }

  async linkConversion(
    id: string,
    patch: { convertedQuotationId?: string; convertedAppointmentId?: string },
  ): Promise<void> {
    await this.database.db
      .updateTable('leads')
      .set(
        defined({
          converted_quotation_id: patch.convertedQuotationId,
          converted_appointment_id: patch.convertedAppointmentId,
        }) as Updateable<DB['leads']>,
      )
      .where('id', '=', id)
      .execute();
  }
}
