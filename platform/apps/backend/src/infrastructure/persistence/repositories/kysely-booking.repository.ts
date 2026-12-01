import { Injectable } from '@nestjs/common';
import type { Selectable } from 'kysely';
import type { DB } from '../database/db.types';
import type { AppointmentStatus } from '@nxtgen/shared-types';
import { sql } from 'kysely';
import type { BookingRepository } from '../../../domain/bookings/booking.repository';
import type { ListResult, Paging, Versioned } from '../../../domain/shared/repository';
import type { Appointment, Slot } from '../../../domain/bookings/booking-policy';
import { Database } from '../database/database';
import { defined, versionedUpdate } from './repository.helpers';

// ---------------------------------------------------------------------------

const toSlot = (r: Pick<Selectable<DB['availability_slots']>, (typeof SLOT_PUBLIC_COLUMNS)[number]>): Slot => ({
  id: r.id,
  resourceKey: r.resource_key,
  serviceId: r.service_id,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  timezone: r.timezone,
  capacity: r.capacity,
  bookedCount: r.booked_count,
  isBlocked: r.is_blocked,
});

const toAppointment = (r: Selectable<DB['appointments']>): Appointment => ({
  id: r.id,
  reference: r.reference,
  leadId: r.lead_id,
  quotationId: r.quotation_id,
  serviceId: r.service_id,
  slotId: r.slot_id,
  startsAt: r.starts_at,
  endsAt: r.ends_at,
  customerTimezone: r.customer_timezone,
  status: r.status,
  customerName: r.customer_name,
  email: r.email,
  phone: r.phone,
  postcode: r.postcode,
  version: r.version,
});

const SLOT_PUBLIC_COLUMNS = [
  'id',
  'resource_key',
  'service_id',
  'starts_at',
  'ends_at',
  'timezone',
  'capacity',
  'booked_count',
  'is_blocked',
] as const;

@Injectable()
export class KyselyBookingRepository implements BookingRepository {
  constructor(private readonly database: Database) {}

  async findSlot(id: string): Promise<Slot | null> {
    const row = await this.database.db
      .selectFrom('availability_slots')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row ? toSlot(row) : null;
  }

  /** Atomic capacity claim via app.claim_slot (works for every caller allowed to book, BUSINESS-RULES #8). */
  async claimSlot(id: string): Promise<boolean> {
    const { rows } = await sql<{ claimed: boolean }>`select app.claim_slot(${id}::uuid) as claimed`.execute(
      this.database.db,
    );
    return rows[0]?.claimed === true;
  }

  async releaseSlot(id: string): Promise<void> {
    await sql`select app.release_slot(${id}::uuid)`.execute(this.database.db);
  }

  async listOpenSlots(filter: { serviceId?: string; from: Date; to: Date }): Promise<Slot[]> {
    // Public path runs as `anon`, which only has column-level SELECT: never selectAll() here.
    let q = this.database.db
      .selectFrom('availability_slots')
      .select(SLOT_PUBLIC_COLUMNS)
      .where('deleted_at', 'is', null)
      .where('is_blocked', '=', false)
      .where(sql<boolean>`booked_count < capacity`)
      .where('starts_at', '>=', filter.from)
      .where('starts_at', '<', filter.to);
    if (filter.serviceId)
      q = q.where((eb) => eb.or([eb('service_id', 'is', null), eb('service_id', '=', filter.serviceId!)]));
    return (await q.orderBy('starts_at').limit(500).execute()).map(toSlot);
  }

  async listSlots(filter: { from: Date; to: Date }): Promise<Slot[]> {
    const rows = await this.database.db
      .selectFrom('availability_slots')
      .selectAll()
      .where('deleted_at', 'is', null)
      .where('starts_at', '>=', filter.from)
      .where('starts_at', '<', filter.to)
      .orderBy('starts_at')
      .limit(2000)
      .execute();
    return rows.map(toSlot);
  }

  async createSlots(slots: Omit<Slot, 'id' | 'bookedCount'>[]): Promise<{ created: number; skippedOverlaps: number }> {
    if (slots.length === 0) return { created: 0, skippedOverlaps: 0 };
    // ON CONFLICT doesn't cover exclusion constraints, so skip overlaps explicitly with NOT EXISTS.
    let created = 0;
    for (const s of slots) {
      const r = await sql<{ id: string }>`
        insert into availability_slots (resource_key, service_id, starts_at, ends_at, timezone, capacity, is_blocked)
        select ${s.resourceKey}, ${s.serviceId}, ${s.startsAt}, ${s.endsAt}, ${s.timezone}, ${s.capacity}, ${s.isBlocked}
        where not exists (
          select 1 from availability_slots x
           where x.resource_key = ${s.resourceKey} and x.deleted_at is null
             and tstzrange(x.starts_at, x.ends_at, '[)') && tstzrange(${s.startsAt}::timestamptz, ${s.endsAt}::timestamptz, '[)'))
        returning id`.execute(this.database.db);
      created += r.rows.length;
    }
    return { created, skippedOverlaps: slots.length - created };
  }

  async createAppointment(a: Parameters<BookingRepository['createAppointment']>[0]): Promise<Appointment> {
    const row = await this.database.db
      .insertInto('appointments')
      .values({
        manage_token_hash: a.manageTokenHash,
        lead_id: a.leadId,
        quotation_id: a.quotationId,
        service_id: a.serviceId,
        area_id: a.areaId,
        slot_id: a.slotId,
        starts_at: a.startsAt,
        ends_at: a.endsAt,
        customer_timezone: a.customerTimezone,
        status: a.status,
        customer_name: a.customerName,
        email: a.email,
        phone: a.phone,
        postcode: a.postcode,
        notes: a.notes,
        rescheduled_from_id: a.rescheduledFromId ?? null,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toAppointment(row);
  }

  async listByLead(leadId: string): Promise<Appointment[]> {
    const rows = await this.database.db
      .selectFrom('appointments')
      .selectAll()
      .where('lead_id', '=', leadId)
      .where('deleted_at', 'is', null)
      .orderBy('starts_at', 'desc')
      .limit(100)
      .execute();
    return rows.map(toAppointment);
  }

  async listByQuotation(quotationId: string): Promise<Appointment[]> {
    const rows = await this.database.db
      .selectFrom('appointments')
      .selectAll()
      .where('quotation_id', '=', quotationId)
      .where('deleted_at', 'is', null)
      .orderBy('starts_at', 'desc')
      .limit(100)
      .execute();
    return rows.map(toAppointment);
  }

  async findAppointment(id: string): Promise<Appointment | null> {
    const row = await this.database.db
      .selectFrom('appointments')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row ? toAppointment(row) : null;
  }

  async findByReference(reference: string, manageTokenHash: string): Promise<Appointment | null> {
    const row = await this.database.db
      .selectFrom('appointments')
      .selectAll()
      .where('reference', '=', reference)
      .where('manage_token_hash', '=', manageTokenHash)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row ? toAppointment(row) : null;
  }

  updateAppointment(
    id: string,
    expectedVersion: number,
    patch: Parameters<BookingRepository['updateAppointment']>[2],
  ): Promise<Versioned<Appointment>> {
    return versionedUpdate(
      this.database.db,
      'appointments',
      id,
      expectedVersion,
      defined({
        status: patch.status,
        starts_at: patch.startsAt,
        ends_at: patch.endsAt,
        slot_id: patch.slotId,
        cancelled_at: patch.cancelledAt,
        cancelled_by: patch.cancelledBy,
        cancellation_reason: patch.cancellationReason,
        cutoff_overridden: patch.cutoffOverridden,
      }),
      toAppointment,
    );
  }

  async countUpcomingByService(serviceId: string, now: Date): Promise<number> {
    const r = await this.database.db
      .selectFrom('appointments')
      .select((eb) => eb.fn.countAll<number>().as('n'))
      .where('service_id', '=', serviceId)
      .where('status', 'in', ['pending', 'confirmed'])
      .where('starts_at', '>', now)
      .executeTakeFirstOrThrow();
    return Number(r.n);
  }

  async listAppointments(
    filter: { from?: Date; to?: Date; status?: string[] },
    paging: Paging,
  ): Promise<ListResult<Appointment>> {
    let q = this.database.db.selectFrom('appointments').where('deleted_at', 'is', null);
    if (filter.from) q = q.where('starts_at', '>=', filter.from);
    if (filter.to) q = q.where('starts_at', '<', filter.to);
    if (filter.status?.length) q = q.where('status', 'in', filter.status as AppointmentStatus[]);
    const [rows, count] = await Promise.all([
      q
        .selectAll()
        .orderBy(sql.ref(paging.sort), paging.dir)
        .limit(paging.pageSize)
        .offset((paging.page - 1) * paging.pageSize)
        .execute(),
      q.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
    ]);
    return { items: rows.map(toAppointment), total: Number(count.n) };
  }
}
