import { Inject, Injectable } from '@nestjs/common';
import { BookingPolicy, generateSlots, isValidTimeZone, type Appointment } from '../../domain/bookings/booking-policy';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type ActivityRepository } from '../../domain/activity/activity.repository';
import { type BookingRepository } from '../../domain/bookings/booking.repository';
import { type QuotationRepository } from '../../domain/quotations/quotation.repository';
import { type PricingRepository } from '../../domain/services/pricing.repository';
import { ENV, type Env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/app-error';
import { safeSort, toPage } from '../../shared/pagination/pagination';
import { currentActor } from '../shared/current-actor';
import { unwrap } from '../shared/optimistic-lock';
import { LeadUseCases } from '../leads/lead.use-cases';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { type EventPublisher } from '../ports/event-publisher.port';
import { type Hasher } from '../ports/hasher.port';
import { SPAM_GUARD, type SpamGuard } from '../ports/spam-guard.port';
import type {
  AdminAppointmentStatusDto,
  AdminCancelDto,
  AdminRescheduleDto,
  AvailabilityQueryDto,
  BookAppointmentDto,
  GenerateSlotsDto,
  ListAppointmentsQueryDto,
  ManageBookingDto,
  PublicRescheduleDto,
  ScheduleJobDto,
} from './bookings.dto';

export function formatLocal(d: Date, tz: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
}

@Injectable()
export class BookingUseCases {
  constructor(
    @Inject(REPOSITORIES.bookings) private readonly bookings: BookingRepository,
    @Inject(REPOSITORIES.pricing) private readonly pricing: PricingRepository,
    @Inject(REPOSITORIES.quotations) private readonly quotations: QuotationRepository,
    @Inject(REPOSITORIES.activity) private readonly activity: ActivityRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(PORTS.events) private readonly events: EventPublisher,
    @Inject(PORTS.hasher) private readonly hasher: Hasher,
    @Inject(SPAM_GUARD) private readonly spam: SpamGuard,
    @Inject(ENV) private readonly env: Env,
    private readonly leads: LeadUseCases,
  ) {}

  private tz(requested?: string): string {
    return requested && isValidTimeZone(requested) ? requested : this.env.BUSINESS_TIMEZONE;
  }

  private async activeService(ref: string) {
    const s = await this.pricing.findServiceRef(ref);
    if (!s || s.status !== 'active')
      throw new AppError('VALIDATION_FAILED', 'That service cannot be booked online', {
        fields: { service: ['Not available'] },
      });
    return s;
  }

  // ---------------------------------------------------------------- public

  async availability(q: AvailabilityQueryDto) {
    const service = await this.activeService(q.service);
    const now = this.clock.now();
    const from = new Date(Math.max(new Date(q.from).getTime(), now.getTime()));
    const to = new Date(q.to);
    if (to.getTime() - from.getTime() > 62 * 86_400_000)
      throw new AppError('VALIDATION_FAILED', 'Ask for at most 62 days at a time');
    const tz = this.tz(q.tz);
    const slots = await this.bookings.listOpenSlots({ serviceId: service.id, from, to });
    return slots.map((s) => ({
      id: s.id,
      startsAt: s.startsAt.toISOString(),
      endsAt: s.endsAt.toISOString(),
      localStart: formatLocal(s.startsAt, tz),
      timezone: tz,
      remaining: s.capacity - s.bookedCount,
    }));
  }

  /** BUSINESS-RULES #8/#9: atomic claim, stored in UTC + customer timezone. */
  async book(dto: BookAppointmentDto) {
    const verdict = await this.spam.check({
      honeypot: dto.website,
      startedAt: dto.startedAt,
      captchaToken: dto.captchaToken,
    });
    if (verdict === 'silent_drop') throw new AppError('SPAM_REJECTED', 'Booking could not be completed');
    const service = await this.activeService(dto.service);
    const slot = await this.bookings.findSlot(dto.slotId);
    if (!slot) throw new AppError('SLOT_UNAVAILABLE', 'This time is no longer available');
    BookingPolicy.assertBookable(slot, service.id, this.clock.now());
    if (!(await this.bookings.claimSlot(slot.id)))
      throw new AppError('SLOT_UNAVAILABLE', 'This time has just been booked. Please pick another.');

    const tz = this.tz(dto.timezone);
    const area = dto.postcode ? await this.pricing.findAreaForPostcode(dto.postcode) : null;
    const { lead } = await this.leads.capture({
      fullName: dto.customerName,
      email: dto.email ?? null,
      phone: dto.phone ?? null,
      postcode: dto.postcode ?? null,
      message: dto.notes,
      source: 'booking',
      attribution: dto.attribution,
      serviceId: service.id,
      areaId: area?.id ?? null,
      inServiceArea: dto.postcode ? !!area : null,
      wantsSoonDays: Math.round((slot.startsAt.getTime() - Date.now()) / 86_400_000),
      activityLabel: `Booked ${service.name} for ${formatLocal(slot.startsAt, this.env.BUSINESS_TIMEZONE)}`,
    });

    const token = this.hasher.randomToken();
    const appt = await this.bookings.createAppointment({
      manageTokenHash: this.hasher.hashToken(token),
      leadId: lead.id,
      quotationId: null,
      areaId: area?.id ?? null,
      serviceId: service.id,
      slotId: slot.id,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      customerTimezone: tz,
      status: 'confirmed',
      customerName: dto.customerName,
      email: dto.email ?? null,
      phone: dto.phone ?? null,
      postcode: dto.postcode ?? null,
      notes: dto.notes ?? '',
    });
    await this.notify('appointment.booked', appt, { manageUrl: this.manageUrl(appt.reference, token) });
    return {
      reference: appt.reference,
      startsAt: appt.startsAt.toISOString(),
      endsAt: appt.endsAt.toISOString(),
      localStart: formatLocal(appt.startsAt, tz),
      timezone: tz,
      manageToken: token,
    };
  }

  async cancelByCustomer(reference: string, dto: ManageBookingDto) {
    const appt = await this.byToken(reference, dto.token);
    BookingPolicy.assertChangeAllowed(appt, {
      now: this.clock.now(),
      cutoffHours: this.env.BOOKING_CANCEL_CUTOFF_HOURS,
      by: 'customer',
    });
    return this.cancel(appt, 'customer', dto.reason ?? 'Cancelled online', false);
  }

  async rescheduleByCustomer(reference: string, dto: PublicRescheduleDto) {
    const appt = await this.byToken(reference, dto.token);
    BookingPolicy.assertChangeAllowed(appt, {
      now: this.clock.now(),
      cutoffHours: this.env.BOOKING_CANCEL_CUTOFF_HOURS,
      by: 'customer',
    });
    return this.moveTo(appt, dto.slotId, false);
  }

  // ---------------------------------------------------------------- admin

  async list(q: ListAppointmentsQueryDto) {
    const { items, total } = await this.bookings.listAppointments(
      { from: q.from ? new Date(q.from) : undefined, to: q.to ? new Date(q.to) : undefined, status: q.status },
      {
        page: q.page,
        pageSize: q.pageSize,
        sort: safeSort(q.sort, ['starts_at', 'created_at', 'status'] as const, 'starts_at'),
        dir: q.dir,
      },
    );
    return toPage(items, total, q.page, q.pageSize);
  }

  async get(id: string) {
    const a = await this.bookings.findAppointment(id);
    if (!a) throw AppError.notFound('Appointment', id);
    return { ...a, activity: await this.activity.list({ appointmentId: id }) };
  }

  async adminCancel(id: string, dto: AdminCancelDto) {
    const appt = await this.requireVersion(id, dto.version);
    const { cutoffOverridden } = BookingPolicy.assertChangeAllowed(appt, {
      now: this.clock.now(),
      cutoffHours: this.env.BOOKING_CANCEL_CUTOFF_HOURS,
      by: 'admin',
      reason: dto.reason,
    });
    return this.cancel(appt, 'admin', dto.reason, cutoffOverridden);
  }

  async adminReschedule(id: string, dto: AdminRescheduleDto) {
    const appt = await this.requireVersion(id, dto.version);
    const { cutoffOverridden } = BookingPolicy.assertChangeAllowed(appt, {
      now: this.clock.now(),
      cutoffHours: this.env.BOOKING_CANCEL_CUTOFF_HOURS,
      by: 'admin',
      reason: dto.reason,
    });
    return this.moveTo(appt, dto.slotId, cutoffOverridden, dto.reason);
  }

  async adminSetStatus(id: string, dto: AdminAppointmentStatusDto) {
    const appt = await this.requireVersion(id, dto.version);
    const allowed: Record<string, string[]> = { pending: ['confirmed'], confirmed: ['completed', 'no_show'] };
    if (!allowed[appt.status]?.includes(dto.status)) {
      throw new AppError('INVALID_TRANSITION', `Cannot move an appointment from ${appt.status} to ${dto.status}`);
    }
    if (dto.status !== 'confirmed' && appt.startsAt.getTime() > this.clock.now().getTime()) {
      throw new AppError(
        'INVALID_TRANSITION',
        'An appointment can only be completed or marked no-show after it starts',
      );
    }
    const updated = unwrap(
      await this.bookings.updateAppointment(id, dto.version, { status: dto.status }),
      'Appointment',
      id,
    );
    await this.activity.add(
      { appointmentId: id },
      { kind: 'status_change', body: `${appt.status} → ${dto.status}`, authorId: currentActor().id },
    );
    return updated;
  }

  /**
   * BUSINESS-RULES #20: book the job for an accepted quotation. The appointment carries the
   * quotation and its lead; the database refuses anything else (not accepted, a second live job,
   * a different lead) and moves the lead along. The customer gets the usual confirmation email.
   */
  async scheduleForQuotation(quotationId: string, dto: ScheduleJobDto) {
    const q = await this.quotations.findById(quotationId);
    if (!q) throw AppError.notFound('Quotation', quotationId);
    if (q.version !== dto.version) throw AppError.conflict(q.version, q);
    if (q.status !== 'accepted')
      throw new AppError(
        'INVALID_TRANSITION',
        `Only an accepted quotation can be booked (${q.reference} is ${q.status.replace('_', ' ')})`,
      );
    if (!q.leadId)
      throw new AppError('INVALID_TRANSITION', `${q.reference} isn't linked to a lead, so it can't be booked`);
    const live = (await this.bookings.listByQuotation(q.id)).find((a) => ['pending', 'confirmed'].includes(a.status));
    if (live)
      throw new AppError(
        'INVALID_TRANSITION',
        `${q.reference} already has a booked job (${live.reference}). Reschedule that one instead.`,
      );

    const serviceRef = dto.serviceId ?? q.serviceId;
    const service = serviceRef ? await this.pricing.findServiceRef(serviceRef) : null;
    if (!service)
      throw new AppError('VALIDATION_FAILED', 'Choose the service for this job', {
        fields: { serviceId: ['Required'] },
      });

    const slot = await this.bookings.findSlot(dto.slotId);
    if (!slot) throw new AppError('SLOT_UNAVAILABLE', 'This time is no longer available');
    BookingPolicy.assertBookable(slot, service.id, this.clock.now());
    if (!(await this.bookings.claimSlot(slot.id)))
      throw new AppError('SLOT_UNAVAILABLE', 'This time has just been booked. Please pick another.');

    const token = this.hasher.randomToken();
    const appt = await this.bookings.createAppointment({
      manageTokenHash: this.hasher.hashToken(token),
      leadId: q.leadId,
      quotationId: q.id,
      areaId: q.areaId,
      serviceId: service.id,
      slotId: slot.id,
      startsAt: slot.startsAt,
      endsAt: slot.endsAt,
      customerTimezone: this.env.BUSINESS_TIMEZONE,
      status: 'confirmed',
      customerName: q.customerName,
      email: q.email,
      phone: q.phone,
      postcode: q.postcode,
      notes: dto.notes ?? '',
    });
    const when = formatLocal(slot.startsAt, this.env.BUSINESS_TIMEZONE);
    const actor = currentActor();
    await this.activity.add(
      { appointmentId: appt.id },
      { kind: 'system', body: `Booked from quotation ${q.reference}`, authorId: actor.id, meta: { quotationId: q.id } },
    );
    await this.activity.add(
      { quotationId: q.id },
      {
        kind: 'system',
        body: `Job ${appt.reference} booked for ${when}`,
        authorId: actor.id,
        meta: { appointmentId: appt.id },
      },
    );
    await this.notify('appointment.booked', appt, { manageUrl: this.manageUrl(appt.reference, token) });
    return this.get(appt.id);
  }

  slots(from: string, to: string) {
    return this.bookings.listSlots({ from: new Date(from), to: new Date(to) });
  }

  async generateSlots(dto: GenerateSlotsDto) {
    const timezone = dto.timezone ?? this.env.BUSINESS_TIMEZONE;
    const planned = generateSlots({ ...dto, timezone }).filter(
      (s) => s.startsAt.getTime() > this.clock.now().getTime(),
    );
    return this.bookings.createSlots(
      planned.map((p) => ({
        ...p,
        resourceKey: dto.resourceKey ?? 'team-1',
        serviceId: dto.serviceId ?? null,
        timezone,
        capacity: dto.capacity ?? 1,
        isBlocked: false,
      })),
    );
  }

  // ---------------------------------------------------------------- internals

  private async cancel(appt: Appointment, by: 'customer' | 'admin', reason: string, cutoffOverridden: boolean) {
    const updated = unwrap(
      await this.bookings.updateAppointment(appt.id, appt.version, {
        status: 'cancelled',
        cancelledAt: this.clock.now(),
        cancelledBy: by,
        cancellationReason: reason,
        cutoffOverridden: cutoffOverridden || undefined,
      }),
      'Appointment',
      appt.id,
    );
    if (appt.slotId) await this.bookings.releaseSlot(appt.slotId);
    await this.activity.add(
      { appointmentId: appt.id },
      {
        kind: 'status_change',
        body: `Cancelled by ${by}: ${reason}${cutoffOverridden ? ' (cutoff overridden)' : ''}`,
      },
    );
    await this.notify('appointment.cancelled', updated, { cancelledBy: by, reason });
    return { reference: updated.reference, status: updated.status };
  }

  /** Claim the new slot first, then release the old one: never leaves the customer with nothing. */
  private async moveTo(appt: Appointment, slotId: string, cutoffOverridden: boolean, reason?: string) {
    if (appt.slotId === slotId) throw new AppError('VALIDATION_FAILED', 'Pick a different time');
    const slot = await this.bookings.findSlot(slotId);
    if (!slot) throw new AppError('SLOT_UNAVAILABLE', 'This time is no longer available');
    BookingPolicy.assertBookable(slot, appt.serviceId, this.clock.now());
    if (!(await this.bookings.claimSlot(slot.id)))
      throw new AppError('SLOT_UNAVAILABLE', 'This time has just been booked. Please pick another.');
    const updated = unwrap(
      await this.bookings.updateAppointment(appt.id, appt.version, {
        slotId: slot.id,
        startsAt: slot.startsAt,
        endsAt: slot.endsAt,
        status: 'confirmed',
        cutoffOverridden: cutoffOverridden || undefined,
      }),
      'Appointment',
      appt.id,
    );
    if (appt.slotId) await this.bookings.releaseSlot(appt.slotId);
    await this.activity.add(
      { appointmentId: appt.id },
      {
        kind: 'status_change',
        body: `Rescheduled ${appt.startsAt.toISOString()} → ${slot.startsAt.toISOString()}${reason ? `: ${reason}` : ''}`,
      },
    );
    await this.notify('appointment.rescheduled', updated, {});
    return {
      reference: updated.reference,
      startsAt: updated.startsAt.toISOString(),
      localStart: formatLocal(updated.startsAt, updated.customerTimezone),
    };
  }

  private async byToken(reference: string, token: string): Promise<Appointment> {
    const appt = await this.bookings.findByReference(reference, this.hasher.hashToken(token));
    if (!appt) throw AppError.notFound('Booking');
    return appt;
  }

  private async requireVersion(id: string, version: number): Promise<Appointment> {
    const appt = await this.bookings.findAppointment(id);
    if (!appt) throw AppError.notFound('Appointment', id);
    if (appt.version !== version) throw AppError.conflict(appt.version, appt);
    return appt;
  }

  private manageUrl(reference: string, token: string): string | undefined {
    const origin = this.env.CORS_PUBLIC_ORIGINS[0];
    return origin
      ? `${origin}/booking/manage?ref=${encodeURIComponent(reference)}&token=${encodeURIComponent(token)}`
      : undefined;
  }

  private notify(
    topic: 'appointment.booked' | 'appointment.rescheduled' | 'appointment.cancelled',
    a: Appointment,
    extra: Record<string, unknown>,
  ) {
    return this.events.publish({
      topic,
      aggregateType: 'appointment',
      aggregateId: a.id,
      payload: {
        reference: a.reference,
        customerName: a.customerName,
        email: a.email,
        timezone: a.customerTimezone,
        localStart: formatLocal(a.startsAt, a.customerTimezone),
        startsAt: a.startsAt.toISOString(),
        ...extra,
      },
    });
  }
}
