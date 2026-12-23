import { Inject, Injectable } from '@nestjs/common';
import { quotationActions, type QuotationStatus } from '@nxtgen/shared-types';
import { type ActivityRepository } from '../../domain/activity/activity.repository';
import { type FormRepository } from '../../domain/forms/form.repository';
import { assertReviewable, type Quotation } from '../../domain/quotations/quotation';
import { type QuotationRepository } from '../../domain/quotations/quotation.repository';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type PricingRepository } from '../../domain/services/pricing.repository';
import { type VisitRepository } from '../../domain/visits/visit.repository';
import { AppError } from '../../shared/errors/app-error';
import { decodeCursor, safeSort, toCursorPage, toPage } from '../../shared/pagination/pagination';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { unwrap } from '../shared/optimistic-lock';
import type { AddActivityDto, ScheduleVisitDto } from '../visits/visits.dto';
import { VisitUseCases } from '../visits/visit.use-cases';
import type { ListQuotationsQueryDto, RejectQuotationDto } from './quotations.dto';

const SORTABLE = ['submitted_at', 'status', 'customer_name', 'updated_at'] as const;

/** Owner review of website quotations (spec §3.1): Schedule visit, Reject or Expire, only while New. */
@Injectable()
export class QuotationUseCases {
  constructor(
    @Inject(REPOSITORIES.quotations) private readonly quotations: QuotationRepository,
    @Inject(REPOSITORIES.forms) private readonly forms: FormRepository,
    @Inject(REPOSITORIES.pricing) private readonly pricing: PricingRepository,
    @Inject(REPOSITORIES.activity) private readonly activity: ActivityRepository,
    @Inject(REPOSITORIES.visits) private readonly visitRepo: VisitRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
    private readonly visits: VisitUseCases,
  ) {}

  async list(q: ListQuotationsQueryDto) {
    const filter = { q: q.q, status: q.status, serviceId: q.serviceId, source: q.source, channel: q.channel };
    if (q.cursor !== undefined) {
      const rows = await this.quotations.listByCursor(filter, decodeCursor(q.cursor || undefined), q.pageSize);
      return toCursorPage(rows, q.pageSize, (r) => ({ at: r.submittedAt.toISOString(), id: r.id }));
    }
    const { items, total } = await this.quotations.list(filter, {
      page: q.page,
      pageSize: q.pageSize,
      sort: safeSort(q.sort, SORTABLE, 'submitted_at'),
      dir: q.sort ? q.dir : 'desc',
    });
    return toPage(items, total, q.page, q.pageSize);
  }

  statusCounts(): Promise<Record<QuotationStatus, number>> {
    return this.quotations.statusCounts();
  }

  async get(id: string) {
    const q = await this.find(id);
    const [activity, formVersion, service, visit] = await Promise.all([
      this.activity.list({ quotationId: id }),
      q.formVersionId ? this.forms.findVersion(q.formVersionId) : null,
      q.serviceId ? this.pricing.findServiceRef(q.serviceId) : null,
      this.visitRepo.findBySource({ quotationId: id }),
    ]);
    return {
      ...q,
      activity,
      formVersion,
      serviceName: service?.name ?? null,
      visit: visit ? this.visits.view(visit) : null,
      actions: quotationActions(q.status),
    };
  }

  async addActivity(id: string, dto: AddActivityDto) {
    await this.find(id);
    return this.activity.add({ quotationId: id }, { kind: dto.kind ?? 'note', body: dto.body });
  }

  /** Creates the visit (customer details copied onto it); the database marks the quotation Scheduled. */
  async scheduleVisit(id: string, dto: ScheduleVisitDto) {
    const q = unwrap(await this.quotations.lock(id, dto.version), 'Quotation', id);
    assertReviewable(q);
    const service = q.serviceId ? await this.pricing.findServiceRef(q.serviceId) : null;
    const visit = await this.visits.schedule({
      sourceType: 'quotation',
      quotationId: q.id,
      leadId: null,
      dueDate: dto.dueDate,
      dueTime: dto.dueTime ?? null,
      assignedTo: dto.assigneeId,
      brief: dto.brief ?? '',
      customerName: q.customerName,
      phone: q.phone,
      email: q.email,
      addressLine: dto.addressLine ?? q.addressLine,
      postcode: q.postcode,
      serviceId: q.serviceId,
      serviceLabel: service?.name ?? '',
    });
    return { quotation: await this.find(id), visit };
  }

  async reject(id: string, dto: RejectQuotationDto): Promise<Quotation> {
    assertReviewable(await this.find(id));
    return unwrap(
      await this.quotations.update(id, dto.version, { status: 'rejected', rejectionRemarks: dto.remarks }),
      'Quotation',
      id,
    );
  }

  async expire(id: string, version: number): Promise<Quotation> {
    assertReviewable(await this.find(id));
    return unwrap(await this.quotations.update(id, version, { status: 'expired' }), 'Quotation', id);
  }

  /** Spam or test submissions only: New and without a visit (the database refuses anything else). */
  async remove(id: string, version: number): Promise<void> {
    const q = await this.find(id);
    if (q.status !== 'new')
      throw new AppError('INVALID_TRANSITION', 'Only New quotations can be deleted. Reject or expire it instead.');
    unwrap(await this.quotations.update(id, version, { deletedAt: this.clock.now() }), 'Quotation', id);
  }

  private async find(id: string): Promise<Quotation> {
    const q = await this.quotations.findById(id);
    if (!q) throw AppError.notFound('Quotation', id);
    return q;
  }
}
