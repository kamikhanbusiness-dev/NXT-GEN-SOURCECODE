import { Inject, Injectable } from '@nestjs/common';
import { LEAD_TRANSITIONS, type LeadSource, type LeadStatus } from '@nxtgen/shared-types';
import { type ActivityRepository } from '../../domain/activity/activity.repository';
import {
  assertLeadMove,
  decideDuplicate,
  normalizeEmail,
  normalizePhone,
  serviceSlugFor,
  type Lead,
} from '../../domain/leads/lead';
import { type LeadRepository } from '../../domain/leads/lead.repository';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type PricingRepository } from '../../domain/services/pricing.repository';
import { type VisitRepository } from '../../domain/visits/visit.repository';
import { ENV, type Env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/app-error';
import { safeSort, toPage } from '../../shared/pagination/pagination';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { type EventPublisher } from '../ports/event-publisher.port';
import { websiteAttribution } from '../shared/attribution';
import { currentActor } from '../shared/current-actor';
import { unwrap } from '../shared/optimistic-lock';
import type { AddActivityDto, ScheduleVisitDto } from '../visits/visits.dto';
import { VisitUseCases } from '../visits/visit.use-cases';
import type {
  CreateLeadDto,
  ListLeadsQueryDto,
  MarkContactedDto,
  MarkNotInterestedDto,
  UpdateLeadDto,
} from './leads.dto';

export interface CaptureInput {
  fullName: string;
  email: string | null;
  phone: string | null;
  postcode: string | null;
  message?: string;
  source: LeadSource;
  /** What the visitor said they want, e.g. "Servicing / maintenance" */
  serviceLabel?: string | null;
  serviceId?: string | null;
  /** Raw attribution from the website (cleaned here); ignored for leads typed in by the Owner */
  attribution?: Record<string, unknown>;
  /** Which website form sent it, set by the API */
  form?: string;
  consentMarketing?: boolean;
}

const SORTABLE = ['created_at', 'last_submitted_at', 'full_name', 'status', 'last_contacted_at'] as const;

/** Leads (spec §3.2): the Owner calls each enquiry, then schedules a visit or closes it. */
@Injectable()
export class LeadUseCases {
  constructor(
    @Inject(REPOSITORIES.leads) private readonly leads: LeadRepository,
    @Inject(REPOSITORIES.activity) private readonly activity: ActivityRepository,
    @Inject(REPOSITORIES.pricing) private readonly pricing: PricingRepository,
    @Inject(REPOSITORIES.visits) private readonly visitRepo: VisitRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(PORTS.events) private readonly events: EventPublisher,
    @Inject(ENV) private readonly env: Env,
    private readonly visits: VisitUseCases,
  ) {}

  /** Every inbound enquiry (website or manual). A repeat from the same person joins their open lead (spec A11). */
  async capture(input: CaptureInput): Promise<{ lead: Pick<Lead, 'id'>; outcome: 'created' | 'attached' }> {
    const emailNormalized = normalizeEmail(input.email);
    const phoneE164 = normalizePhone(input.phone);
    if (!emailNormalized && !phoneE164) {
      const fields: Record<string, string[]> = {};
      if (input.phone) fields.phone = ['Enter a valid UK phone number, e.g. 0115 123 4567 or 07123 456789'];
      if (input.email) fields.email = ['Enter a valid email address, e.g. name@example.com'];
      if (!input.phone && !input.email) {
        fields.email = ['Enter an email address or a phone number'];
        fields.phone = ['Enter a phone number or an email address'];
      }
      throw new AppError('VALIDATION_FAILED', 'Provide a valid email address or phone number', { fields });
    }

    const decision = decideDuplicate(
      { emailNormalized, phoneE164 },
      await this.leads.findDedupeCandidates(emailNormalized, phoneE164),
      this.env.LEAD_DEDUPE_DAYS,
      this.clock.now(),
    );
    const attribution = input.source === 'manual' ? {} : websiteAttribution(input.attribution, this.env, input.form);
    const label = input.source === 'callback' ? 'Call-back requested' : 'Enquiry';

    if (decision.action === 'attach') {
      await this.leads.recordResubmission(decision.leadId, { attribution, message: input.message });
      const line = `${label} again (matched on ${decision.matchedOn})${input.message ? `: ${input.message}` : ''}`;
      if (input.source === 'manual') await this.activity.add({ leadId: decision.leadId }, { kind: 'note', body: line });
      else await this.activity.addSystem({ leadId: decision.leadId }, line.slice(0, 5000), { source: input.source });
      return { lead: { id: decision.leadId }, outcome: 'attached' };
    }

    const serviceId = input.serviceId ?? (await this.activeServiceId(serviceSlugFor(input.serviceLabel)));
    const lead = await this.leads.create({
      fullName: input.fullName,
      email: input.email,
      emailNormalized,
      phone: input.phone,
      phoneE164,
      postcode: input.postcode?.toUpperCase() ?? null,
      message: input.message ?? '',
      serviceId,
      serviceLabel: (input.serviceLabel ?? '').slice(0, 120),
      source: input.source,
      attribution,
      consentMarketing: input.consentMarketing ?? false,
    });
    // The office is told about website enquiries; a lead the Owner typed in needs no alert.
    if (input.source !== 'manual')
      await this.events.publish({
        topic: 'lead.created',
        aggregateType: 'lead',
        aggregateId: lead.id,
        payload: { leadId: lead.id, source: input.source },
      });
    return { lead, outcome: 'created' };
  }

  async list(q: ListLeadsQueryDto) {
    const { items, total } = await this.leads.list(
      { q: q.q, status: q.status, source: q.source, channel: q.channel },
      {
        page: q.page,
        pageSize: q.pageSize,
        sort: safeSort(q.sort, SORTABLE, 'last_submitted_at'),
        dir: q.sort ? q.dir : 'desc',
      },
    );
    return toPage(items, total, q.page, q.pageSize);
  }

  statusCounts(): Promise<Record<LeadStatus, number>> {
    return this.leads.statusCounts();
  }

  async get(id: string) {
    const lead = await this.find(id);
    const [activity, service, visit] = await Promise.all([
      this.activity.list({ leadId: id }),
      lead.serviceId ? this.pricing.findServiceRef(lead.serviceId) : null,
      this.visitRepo.findBySource({ leadId: id }),
    ]);
    return {
      ...lead,
      activity,
      serviceName: service?.name ?? null,
      visit: visit ? this.visits.view(visit) : null,
      nextStatuses: [...LEAD_TRANSITIONS[lead.status]],
    };
  }

  async createManual(dto: CreateLeadDto) {
    const r = await this.capture({
      fullName: dto.fullName,
      email: dto.email ?? null,
      phone: dto.phone ?? null,
      postcode: dto.postcode ?? null,
      message: dto.message,
      source: 'manual',
      serviceId: dto.serviceId ?? null,
    });
    if (r.outcome === 'created')
      await this.activity.add({ leadId: r.lead.id }, { kind: 'note', body: `Added by ${currentActor().fullName}` });
    return { ...(await this.get(r.lead.id)), outcome: r.outcome };
  }

  /** Correct contact details. */
  async update(id: string, dto: UpdateLeadDto) {
    const email = dto.email === '' ? null : dto.email;
    const phone = dto.phone === '' ? null : dto.phone;
    const before = await this.find(id);
    const next = {
      email: email === undefined ? before.email : email,
      phone: phone === undefined ? before.phone : phone,
    };
    const phoneE164 = phone === undefined ? undefined : normalizePhone(phone);
    if (phone && !phoneE164)
      throw new AppError('VALIDATION_FAILED', 'Enter a valid UK phone number', {
        fields: { phone: ['Not a valid number'] },
      });
    if (!normalizeEmail(next.email) && !normalizePhone(next.phone))
      throw new AppError('VALIDATION_FAILED', 'Keep an email address or a phone number', {
        fields: { email: ['Email or phone required'], phone: ['Phone or email required'] },
      });
    return unwrap(
      await this.leads.update(id, dto.version, {
        fullName: dto.fullName,
        email,
        emailNormalized: email === undefined ? undefined : normalizeEmail(email),
        phone,
        phoneE164,
        postcode: dto.postcode === '' ? null : dto.postcode?.toUpperCase(),
        serviceId: dto.serviceId,
      }),
      'Lead',
      id,
    );
  }

  /** Log the discovery call (or any note). A call or email also stamps "last contacted". */
  async addActivity(id: string, dto: AddActivityDto) {
    await this.find(id);
    const kind = dto.kind ?? 'note';
    if (kind !== 'note') await this.leads.touchContacted(id, this.clock.now());
    return this.activity.add({ leadId: id }, { kind, body: dto.body });
  }

  async markContacted(id: string, dto: MarkContactedDto) {
    const lead = unwrap(await this.leads.lock(id, dto.version), 'Lead', id);
    assertLeadMove(lead, 'contacted');
    if (dto.note) await this.activity.add({ leadId: id }, { kind: 'call', body: dto.note });
    return unwrap(
      await this.leads.update(id, dto.version, { status: 'contacted', lastContactedAt: this.clock.now() }),
      'Lead',
      id,
    );
  }

  async markNotInterested(id: string, dto: MarkNotInterestedDto) {
    const lead = unwrap(await this.leads.lock(id, dto.version), 'Lead', id);
    assertLeadMove(lead, 'not_interested');
    return unwrap(
      await this.leads.update(id, dto.version, { status: 'not_interested', notInterestedReason: dto.reason || null }),
      'Lead',
      id,
    );
  }

  /** Creates the visit (contact details copied onto it); the database marks the lead Visit scheduled. */
  async scheduleVisit(id: string, dto: ScheduleVisitDto) {
    const lead = unwrap(await this.leads.lock(id, dto.version), 'Lead', id);
    assertLeadMove(lead, 'visit_scheduled');
    const service = lead.serviceId ? await this.pricing.findServiceRef(lead.serviceId) : null;
    const visit = await this.visits.schedule({
      sourceType: 'lead',
      quotationId: null,
      leadId: lead.id,
      dueDate: dto.dueDate,
      dueTime: dto.dueTime ?? null,
      assignedTo: dto.assigneeId,
      brief: dto.brief ?? '',
      customerName: lead.fullName,
      phone: lead.phone,
      email: lead.email,
      addressLine: dto.addressLine ?? '',
      postcode: lead.postcode,
      serviceId: lead.serviceId,
      serviceLabel: service?.name ?? lead.serviceLabel,
    });
    return { lead: await this.find(id), visit };
  }

  /** Spam or test enquiries only: New and without a visit (the database refuses anything else). */
  async remove(id: string, version: number): Promise<void> {
    const lead = await this.find(id);
    if (lead.status !== 'new')
      throw new AppError('INVALID_TRANSITION', 'Only New leads can be deleted. Mark it not interested instead.');
    unwrap(await this.leads.update(id, version, { deletedAt: this.clock.now() }), 'Lead', id);
  }

  private async find(id: string): Promise<Lead> {
    const lead = await this.leads.findById(id);
    if (!lead) throw AppError.notFound('Lead', id);
    return lead;
  }

  private async activeServiceId(slug: string | null): Promise<string | null> {
    if (!slug) return null;
    const s = await this.pricing.findServiceRef(slug);
    return s?.status === 'active' ? s.id : null;
  }
}
