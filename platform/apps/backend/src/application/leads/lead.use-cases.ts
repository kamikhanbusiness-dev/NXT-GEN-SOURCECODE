import { Inject, Injectable } from '@nestjs/common';
import { jobStage, leadStatusIsAutomatic, type LeadSource } from '@nxtgen/shared-types';
import { type QuotationRepository } from '../../domain/quotations/quotation.repository';
import { type BookingRepository } from '../../domain/bookings/booking.repository';
import { decideDuplicate, normalizeEmail, normalizePhone, scoreLead, type Lead } from '../../domain/leads/lead';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type ActivityRepository } from '../../domain/activity/activity.repository';
import { type LeadRepository } from '../../domain/leads/lead.repository';
import { ENV, type Env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/app-error';
import { safeSort, toPage } from '../../shared/pagination/pagination';
import { currentActor } from '../shared/current-actor';
import { unwrap } from '../shared/optimistic-lock';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { type EventPublisher } from '../ports/event-publisher.port';
import type { AddNoteDto, CreateLeadDto, ListLeadsQueryDto, UpdateLeadDto } from './leads.dto';

export interface CaptureInput {
  /** Extra fields for the lead.created event (e.g. viaQuotation: a quotation notification follows) */
  eventMeta?: Record<string, unknown>;
  fullName: string;
  email: string | null;
  phone: string | null;
  postcode: string | null;
  message?: string;
  source: LeadSource;
  attribution?: Record<string, unknown>;
  serviceId?: string | null;
  areaId?: string | null;
  inServiceArea?: boolean | null;
  estimatedValueMinor?: number;
  wantsSoonDays?: number | null;
  /** Human label for the activity timeline, e.g. "Quote request Q-2026-000123" */
  activityLabel: string;
}

const SORTABLE = ['created_at', 'last_submitted_at', 'score', 'full_name', 'status'] as const;

@Injectable()
export class LeadUseCases {
  constructor(
    @Inject(REPOSITORIES.leads) private readonly leads: LeadRepository,
    @Inject(REPOSITORIES.quotations) private readonly quotations: QuotationRepository,
    @Inject(REPOSITORIES.bookings) private readonly bookings: BookingRepository,
    @Inject(REPOSITORIES.activity) private readonly activity: ActivityRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(PORTS.events) private readonly events: EventPublisher,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /**
   * Single entry point for every inbound enquiry (quote, booking, contact, callback).
   * BUSINESS-RULES #11: attach to an open duplicate instead of creating noise.
   */
  async capture(
    input: CaptureInput,
  ): Promise<{ lead: Pick<Lead, 'id'>; outcome: 'created' | 'attached' | 'created_linked' }> {
    const emailNormalized = normalizeEmail(input.email);
    const phoneE164 = normalizePhone(input.phone);
    if (!emailNormalized && !phoneE164) {
      // Name the field that is actually wrong, so forms can show the message next to it.
      const fields: Record<string, string[]> = {};
      if (input.phone) fields.phone = ['Enter a valid UK phone number, e.g. 0115 123 4567 or 07123 456789'];
      if (input.email) fields.email = ['Enter a valid email address, e.g. name@example.com'];
      if (!input.phone && !input.email) {
        fields.email = ['Enter an email address or a phone number'];
        fields.phone = ['Enter a phone number or an email address'];
      }
      throw new AppError('VALIDATION_FAILED', 'Provide a valid email address or phone number', { fields });
    }
    const candidates = await this.leads.findDedupeCandidates(emailNormalized, phoneE164);
    const decision = decideDuplicate(
      { emailNormalized, phoneE164 },
      candidates,
      this.env.LEAD_DEDUPE_DAYS,
      this.clock.now(),
    );
    const attribution = input.attribution ?? {};

    const score = scoreLead({
      hasEmail: !!emailNormalized,
      hasPhone: !!phoneE164,
      source: input.source,
      inServiceArea: input.inServiceArea ?? null,
      estimatedValueMinor: input.estimatedValueMinor,
      submissionCount:
        decision.action === 'attach' ? (candidates.find((c) => c.id === decision.leadId)?.submissionCount ?? 1) + 1 : 1,
      wantsSoonDays: input.wantsSoonDays,
    });

    if (decision.action === 'attach') {
      await this.leads.recordResubmission(decision.leadId, { attribution, message: input.message, score });
      await this.activity.add(
        { leadId: decision.leadId },
        {
          kind: 'submission',
          body: `${input.activityLabel} (matched on ${decision.matchedOn})`,
          meta: { source: input.source, attribution },
        },
      );
      return { lead: { id: decision.leadId }, outcome: 'attached' };
    }

    const lead = await this.leads.create({
      fullName: input.fullName,
      email: input.email,
      emailNormalized,
      phone: input.phone,
      phoneE164,
      postcode: input.postcode,
      message: input.message ?? '',
      source: input.source,
      attribution,
      duplicateOfId: decision.action === 'create_linked' ? decision.duplicateOfId : null,
      serviceId: input.serviceId ?? null,
      areaId: input.areaId ?? null,
      score,
    });
    await this.activity.add(
      { leadId: lead.id },
      { kind: 'submission', body: input.activityLabel, meta: { source: input.source, attribution } },
    );
    await this.events.publish({
      topic: 'lead.created',
      aggregateType: 'lead',
      aggregateId: lead.id,
      payload: { leadId: lead.id, source: input.source, score, ...(input.eventMeta ?? {}) },
    });
    return { lead, outcome: decision.action === 'create_linked' ? 'created_linked' : 'created' };
  }

  async list(q: ListLeadsQueryDto) {
    const { items, total } = await this.leads.list(
      { q: q.q, status: q.status, source: q.source, assignedTo: q.assignedTo, minScore: q.minScore },
      {
        page: q.page,
        pageSize: q.pageSize,
        sort: safeSort(q.sort, SORTABLE, 'created_at'),
        dir: q.sort ? q.dir : 'desc',
      },
    );
    return toPage(items, total, q.page, q.pageSize);
  }

  async get(id: string) {
    const lead = await this.leads.findById(id);
    if (!lead) throw AppError.notFound('Lead', id);
    const [activity, quotations, appointments] = await Promise.all([
      this.activity.list({ leadId: id }),
      this.quotations.listByLead(id),
      this.bookings.listByLead(id),
    ]);
    return {
      ...lead,
      activity,
      // BUSINESS-RULES #20: the lead's pipeline. Its status follows these once there are any.
      quotations: quotations.map((q) => ({
        id: q.id,
        reference: q.reference,
        status: q.status,
        channel: q.channel,
        totalMinor: q.totalMinor,
        currency: q.currency,
        submittedAt: q.submittedAt,
        validUntil: q.validUntil,
        jobStage: jobStage(
          q.status,
          appointments.filter((a) => a.quotationId === q.id),
        ),
      })),
      appointments: appointments.map((a) => ({
        id: a.id,
        reference: a.reference,
        status: a.status,
        startsAt: a.startsAt,
        endsAt: a.endsAt,
        quotationId: a.quotationId,
      })),
      statusAutomatic: leadStatusIsAutomatic({ quotations: quotations.length, appointments: appointments.length }),
    };
  }

  /** Manual entry (phone call, walk-in): same dedupe path as the website. */
  async createManual(dto: CreateLeadDto) {
    const actor = currentActor();
    const r = await this.capture({
      fullName: dto.fullName,
      email: dto.email ?? null,
      phone: dto.phone ?? null,
      postcode: dto.postcode ?? null,
      message: dto.message,
      source: dto.source ?? 'manual',
      serviceId: dto.serviceId,
      activityLabel: `Added manually by ${actor.fullName}`,
    });
    return { ...(await this.get(r.lead.id)), outcome: r.outcome };
  }

  async update(id: string, dto: UpdateLeadDto) {
    const before = await this.leads.findById(id);
    if (!before) throw AppError.notFound('Lead', id);
    const { version, ...patch } = dto;
    if (patch.status && patch.status !== before.status) {
      // The database enforces this too (leads_guard_status); checking first gives a clearer answer.
      const [quotes, jobs] = await Promise.all([this.quotations.listByLead(id), this.bookings.listByLead(id)]);
      if (leadStatusIsAutomatic({ quotations: quotes.length, appointments: jobs.length }))
        throw new AppError(
          'INVALID_TRANSITION',
          `This lead's status follows its quotations and bookings (it is ${before.status}). Change the quotation or booking instead.`,
        );
    }
    if (patch.status === 'lost' && !patch.lostReason) {
      throw new AppError('VALIDATION_FAILED', 'Give a reason when marking a lead as lost', {
        fields: { lostReason: ['Required'] },
      });
    }
    const updated = unwrap(
      await this.leads.update(id, version, {
        ...patch,
        lastContactedAt: patch.status === 'contacted' ? this.clock.now() : undefined,
      }),
      'Lead',
      id,
    );
    const actor = currentActor();
    if (patch.status && patch.status !== before.status) {
      await this.activity.add(
        { leadId: id },
        {
          kind: 'status_change',
          body: `${before.status} → ${patch.status}`,
          authorId: actor.id,
          meta: { reason: patch.lostReason },
        },
      );
    }
    if (patch.assignedTo !== undefined && patch.assignedTo !== before.assignedTo) {
      await this.activity.add(
        { leadId: id },
        {
          kind: 'assignment',
          body: patch.assignedTo ? 'Assigned' : 'Unassigned',
          authorId: actor.id,
          meta: { assignedTo: patch.assignedTo },
        },
      );
      if (patch.assignedTo) {
        await this.events.publish({
          topic: 'lead.assigned',
          aggregateType: 'lead',
          aggregateId: id,
          payload: { assigneeId: patch.assignedTo, label: updated.fullName, path: `/leads/${id}` },
        });
      }
    }
    return updated;
  }

  async addNote(id: string, dto: AddNoteDto) {
    if (!(await this.leads.findById(id))) throw AppError.notFound('Lead', id);
    const actor = currentActor();
    if (dto.kind === 'call' || dto.kind === 'email')
      await this.leads.update(id, (await this.leads.findById(id))!.version, { lastContactedAt: this.clock.now() });
    return this.activity.add({ leadId: id }, { kind: dto.kind ?? 'note', body: dto.body, authorId: actor.id });
  }
}
