import { Inject, Injectable } from '@nestjs/common';
import { businessToday, hasRole, isVisitOverdue, SALES_OWNER_ROLE, type VisitSource } from '@nxtgen/shared-types';
import { type ActivityRepository } from '../../domain/activity/activity.repository';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type LeadRepository } from '../../domain/leads/lead.repository';
import { type QuotationRepository } from '../../domain/quotations/quotation.repository';
import { assertDueDate, assertVisitOpen, sourceIdOf, type Visit } from '../../domain/visits/visit';
import { type NewVisit, type VisitFilter, type VisitRepository } from '../../domain/visits/visit.repository';
import { AppError } from '../../shared/errors/app-error';
import { safeSort, toPage } from '../../shared/pagination/pagination';
import { currentActor } from '../shared/current-actor';
import { unwrap } from '../shared/optimistic-lock';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { type EventPublisher } from '../ports/event-publisher.port';
import { DomainError } from '../../domain/shared/domain-error';
import type {
  AddActivityDto,
  CompleteVisitDto,
  ListVisitsQueryDto,
  RecordOutcomeDto,
  UpdateVisitDto,
} from './visits.dto';

const SORTABLE = ['due_date', 'created_at', 'customer_name'] as const;

const isOwner = () => hasRole(currentActor().role, SALES_OWNER_ROLE);

/**
 * Scheduled visits (spec §3.3). Owners see and manage every visit; a worker sees and completes
 * only the visits assigned to them. RLS enforces the same split, so a visit someone may not see
 * is simply "not found".
 */
@Injectable()
export class VisitUseCases {
  constructor(
    @Inject(REPOSITORIES.visits) private readonly visits: VisitRepository,
    @Inject(REPOSITORIES.quotations) private readonly quotations: QuotationRepository,
    @Inject(REPOSITORIES.leads) private readonly leads: LeadRepository,
    @Inject(REPOSITORIES.activity) private readonly activity: ActivityRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(PORTS.events) private readonly events: EventPublisher,
  ) {}

  private today() {
    return businessToday(this.clock.now());
  }

  view(v: Visit) {
    return { ...v, sourceId: sourceIdOf(v), overdue: isVisitOverdue(v, this.today()) };
  }

  async list(q: ListVisitsQueryDto) {
    const actor = currentActor();
    const today = this.today();
    const filter: VisitFilter = {
      q: q.q,
      status: q.status,
      // Workers always get their own list, whatever they ask for.
      assignedTo: isOwner() ? q.assignedTo : actor.id,
      from: q.from,
      to: q.to,
      outcome: q.outcome,
    };
    if (q.view === 'overdue') filter.overdueBefore = today;
    if (q.view === 'today') Object.assign(filter, { status: ['scheduled'], from: today, to: today });
    if (q.view === 'upcoming') Object.assign(filter, { status: ['scheduled'], from: addDays(today, 1) });
    const onlyDone = (filter.status?.length === 1 && filter.status[0] === 'done') || !!filter.outcome?.length;
    const { items, total } = await this.visits.list(filter, {
      page: q.page,
      pageSize: q.pageSize,
      sort: safeSort(q.sort, SORTABLE, 'due_date'),
      // Done visits read newest first; everything else is a to-do list, soonest first.
      dir: q.sort ? q.dir : onlyDone ? 'desc' : 'asc',
    });
    return toPage(
      items.map((v) => this.view(v)),
      total,
      q.page,
      q.pageSize,
    );
  }

  counts() {
    return this.visits.countByStatus(isOwner() ? undefined : currentActor().id);
  }

  async get(id: string) {
    const v = await this.findVisible(id);
    const owner = isOwner();
    const actor = currentActor();
    const [activity, source] = await Promise.all([
      this.activity.list({ visitId: id }),
      owner ? this.sourceSummary(v) : null,
    ]);
    return {
      ...this.view(v),
      activity,
      source,
      canEdit: owner && v.status === 'scheduled',
      canComplete: v.status === 'scheduled' && (owner || v.assignedTo === actor.id),
      canRecordOutcome: owner && v.status === 'done',
    };
  }

  /** Owner: reschedule, reassign, or correct the details while the visit is Scheduled. */
  async update(id: string, dto: UpdateVisitDto) {
    const before = await this.findVisible(id);
    assertVisitOpen(before);
    if (dto.dueDate && dto.dueDate !== before.dueDate) assertDueDate(dto.dueDate, this.today());
    const updated = unwrap(
      await this.visits.update(id, dto.version, {
        dueDate: dto.dueDate,
        dueTime: dto.dueTime,
        assignedTo: dto.assigneeId,
        brief: dto.brief,
        customerName: dto.customerName,
        phone: dto.phone === '' ? null : dto.phone,
        email: dto.email === '' ? null : dto.email,
        addressLine: dto.addressLine,
        postcode: dto.postcode === '' ? null : dto.postcode?.toUpperCase(),
      }),
      'Visit',
      id,
    );
    const reassigned = updated.assignedTo !== before.assignedTo;
    const moved = updated.dueDate !== before.dueDate || updated.dueTime !== before.dueTime;
    if (reassigned || moved) await this.announce(updated, reassigned ? 'assigned' : 'rescheduled');
    return this.view(updated);
  }

  /** The assignee (or an Owner) marks the visit done with what happened on site. */
  async complete(id: string, dto: CompleteVisitDto) {
    const v = await this.findVisible(id);
    assertVisitOpen(v);
    const actor = currentActor();
    if (!isOwner() && v.assignedTo !== actor.id)
      throw new AppError('FORBIDDEN', 'Only the person this visit is assigned to can mark it done');
    const done = unwrap(
      await this.visits.update(id, dto.version, { status: 'done', completionRemarks: dto.remarks }),
      'Visit',
      id,
    );
    await this.events.publish({
      topic: 'visit.completed',
      aggregateType: 'visit',
      aggregateId: id,
      payload: {
        visitId: id,
        reference: done.reference,
        customerName: done.customerName,
        remarks: dto.remarks,
        completedByName: actor.fullName,
        sourceType: done.sourceType,
        sourceId: sourceIdOf(done),
      },
    });
    return this.view(done);
  }

  /**
   * Owner: record what the customer decided after the visit (won with the agreed price, lost with a
   * reason, or still waiting). It can be changed later, e.g. "waiting" → "won"; null clears it.
   */
  async recordOutcome(id: string, dto: RecordOutcomeDto) {
    const v = await this.findVisible(id);
    if (v.status !== 'done')
      throw new DomainError('INVALID_TRANSITION', `Mark visit ${v.reference} done before recording the outcome`);
    const outcome = dto.outcome ?? null;
    const updated = unwrap(
      await this.visits.update(id, dto.version, {
        outcome,
        jobValuePence: outcome === 'won' ? dto.jobValuePence! : null,
        lostReason: outcome === 'lost' ? dto.lostReason! : null,
        outcomeNote: outcome ? (dto.note ?? '') : '',
      }),
      'Visit',
      id,
    );
    return this.view(updated);
  }

  async addActivity(id: string, dto: AddActivityDto) {
    await this.findVisible(id);
    // Calls and emails are logged by the Owner on quotations and leads; on a visit everyone writes notes.
    return this.activity.add({ visitId: id }, { kind: isOwner() ? (dto.kind ?? 'note') : 'note', body: dto.body });
  }

  assignees() {
    return this.visits.assignees();
  }

  /**
   * Creates the visit for a quotation or lead the caller has already locked at the right version.
   * The database moves the source to Scheduled / Visit scheduled in the same statement.
   */
  async schedule(visit: NewVisit) {
    assertDueDate(visit.dueDate, this.today());
    const created = await this.visits.create(visit);
    await this.announce(created, 'assigned');
    return this.view(created);
  }

  /** Emails the assignee (outbox → visit.assigned). */
  private async announce(v: Visit, reason: 'assigned' | 'rescheduled') {
    await this.events.publish({
      topic: 'visit.assigned',
      aggregateType: 'visit',
      aggregateId: v.id,
      payload: {
        visitId: v.id,
        reason,
        reference: v.reference,
        assigneeId: v.assignedTo,
        customerName: v.customerName,
        postcode: v.postcode,
        addressLine: v.addressLine,
        dueDate: v.dueDate,
        dueTime: v.dueTime,
        serviceLabel: v.serviceLabel,
      },
    });
  }

  private async findVisible(id: string): Promise<Visit> {
    const v = await this.visits.findById(id);
    if (!v) throw AppError.notFound('Visit', id);
    return v;
  }

  private async sourceSummary(
    v: Visit,
  ): Promise<{ type: VisitSource; id: string; reference: string; status: string } | null> {
    if (v.quotationId) {
      const q = await this.quotations.findById(v.quotationId);
      return q ? { type: 'quotation', id: q.id, reference: q.reference, status: q.status } : null;
    }
    const l = v.leadId ? await this.leads.findById(v.leadId) : null;
    return l ? { type: 'lead', id: l.id, reference: l.reference, status: l.status } : null;
  }
}

function addDays(date: string, days: number): string {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
