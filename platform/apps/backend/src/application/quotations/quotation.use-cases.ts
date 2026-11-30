import { Inject, Injectable } from '@nestjs/common';
import { QUOTATION_TRANSITIONS, type BulkResult, type QuotationStatus } from '@nxtgen/shared-types';
import { priceLine, resolveActiveTier } from '../../domain/services/pricing';
import { totals, transitionQuotation, type Quotation } from '../../domain/quotations/quotation';
import { DomainError } from '../../domain/shared/domain-error';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type ActivityRepository } from '../../domain/activity/activity.repository';
import { type FormRepository } from '../../domain/forms/form.repository';
import { type LeadRepository } from '../../domain/leads/lead.repository';
import { type NewQuotationItem, type QuotationRepository } from '../../domain/quotations/quotation.repository';
import { type PricingRepository } from '../../domain/services/pricing.repository';
import { ENV, type Env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/app-error';
import { decodeCursor, safeSort, toCursorPage, toPage } from '../../shared/pagination/pagination';
import { currentActor } from '../shared/current-actor';
import { unwrap } from '../shared/optimistic-lock';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { type DocumentRenderer } from '../ports/document-renderer.port';
import { type EventPublisher } from '../ports/event-publisher.port';
import { type UnitOfWork } from '../ports/unit-of-work.port';
import type {
  AssignQuotationDto,
  BulkQuotationStatusDto,
  ChangeQuotationStatusDto,
  ListQuotationsQueryDto,
  SetQuotationItemsDto,
} from './quotations.dto';
import { toItem } from './quotation-item.mapper';

const SORTABLE = ['submitted_at', 'status', 'customer_name', 'total_minor', 'updated_at'] as const;

// ---------------------------------------------------------------------------

@Injectable()
export class QuotationUseCases {
  constructor(
    @Inject(REPOSITORIES.quotations) private readonly quotations: QuotationRepository,
    @Inject(REPOSITORIES.pricing) private readonly pricing: PricingRepository,
    @Inject(REPOSITORIES.forms) private readonly forms: FormRepository,
    @Inject(REPOSITORIES.leads) private readonly leads: LeadRepository,
    @Inject(REPOSITORIES.activity) private readonly activity: ActivityRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(PORTS.events) private readonly events: EventPublisher,
    @Inject(PORTS.uow) private readonly uow: UnitOfWork,
    @Inject(PORTS.documents) private readonly documents: DocumentRenderer,
    @Inject(ENV) private readonly env: Env,
  ) {}

  async list(q: ListQuotationsQueryDto) {
    const filter = {
      q: q.q,
      status: q.status,
      serviceId: q.serviceId,
      assignedTo: q.assignedTo,
      channel: q.channel,
      from: q.from ? new Date(q.from) : undefined,
      to: q.to ? new Date(q.to) : undefined,
    };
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

  async get(id: string) {
    const q = await this.quotations.findById(id);
    if (!q) throw AppError.notFound('Quotation', id);
    const [activity, formVersion, lead] = await Promise.all([
      this.activity.list({ quotationId: id }),
      q.formVersionId ? this.forms.findVersion(q.formVersionId) : null,
      q.leadId ? this.leads.findById(q.leadId) : null,
    ]);
    return { ...q, activity, formVersion, lead, nextStatuses: [...QUOTATION_TRANSITIONS[q.status]] };
  }

  async changeStatus(id: string, dto: ChangeQuotationStatusDto): Promise<Quotation> {
    const q = await this.quotations.findById(id);
    if (!q) throw AppError.notFound('Quotation', id);
    const patch = transitionQuotation(q, dto.status, {
      now: this.clock.now(),
      itemCount: q.items.length,
      validityDays: this.env.QUOTATION_VALIDITY_DAYS,
      validUntil: dto.validUntil?.slice(0, 10),
    });
    const updated = unwrap(await this.quotations.update(id, dto.version, patch), 'Quotation', id);
    const actor = currentActor();
    await this.activity.add(
      { quotationId: id },
      {
        kind: 'status_change',
        body: `${q.status} → ${dto.status}${dto.note ? `: ${dto.note}` : ''}`,
        authorId: actor.id,
      },
    );
    await this.events.publish({
      topic: 'quotation.status_changed',
      aggregateType: 'quotation',
      aggregateId: id,
      payload: { from: q.status, to: dto.status, reference: q.reference },
    });
    return updated;
  }

  /** Per-item outcomes; one failure never rolls back the others' validation (BUSINESS-RULES #16). */
  async bulkStatus(dto: BulkQuotationStatusDto): Promise<BulkResult> {
    const out: BulkResult = { succeeded: [], failed: [] };
    for (const id of dto.ids) {
      try {
        await this.uow.savepoint(async () => {
          const q = await this.quotations.findById(id);
          if (!q) throw AppError.notFound('Quotation', id);
          await this.changeStatus(id, { status: dto.status, version: q.version });
        });
        out.succeeded.push(id);
      } catch (e) {
        const err = e as AppError | DomainError;
        out.failed.push({ id, error: { code: (err as AppError).code ?? 'INTERNAL', message: err.message } });
      }
    }
    return out;
  }

  async assign(id: string, dto: AssignQuotationDto): Promise<Quotation> {
    const updated = unwrap(
      await this.quotations.update(id, dto.version, { assignedTo: dto.assignedTo }),
      'Quotation',
      id,
    );
    const actor = currentActor();
    await this.activity.add(
      { quotationId: id },
      {
        kind: 'assignment',
        body: dto.assignedTo ? 'Assigned' : 'Unassigned',
        authorId: actor.id,
        meta: { assignedTo: dto.assignedTo },
      },
    );
    if (dto.assignedTo) {
      await this.events.publish({
        topic: 'quotation.assigned',
        aggregateType: 'quotation',
        aggregateId: id,
        payload: { assigneeId: dto.assignedTo, label: updated.reference, path: `/quotations/${id}` },
      });
    }
    return updated;
  }

  async addNote(id: string, body: string, kind: 'note' | 'call' | 'email' = 'note') {
    if (!(await this.quotations.findById(id))) throw AppError.notFound('Quotation', id);
    return this.activity.add({ quotationId: id }, { kind, body, authorId: currentActor().id });
  }

  /** Admin composes the quote from tiers at today's prices; new snapshot, old one logged. */
  async setItems(id: string, dto: SetQuotationItemsDto): Promise<Quotation> {
    const q = await this.quotations.findById(id);
    if (!q) throw AppError.notFound('Quotation', id);
    if (!['new', 'in_review'].includes(q.status)) {
      throw new AppError(
        'INVALID_TRANSITION',
        `Items can only be edited while the quotation is new or in review (it is ${q.status})`,
      );
    }
    const now = this.clock.now();
    const tiers = await Promise.all(dto.items.map((i) => this.pricing.findTier(i.pricingId)));
    const serviceIds = [...new Set(tiers.filter(Boolean).map((t) => t!.serviceId))];
    const ctx = await this.pricing.pricingContext(serviceIds, now);
    const items: NewQuotationItem[] = [];
    for (const [i, input] of dto.items.entries()) {
      const tier = tiers[i];
      if (!tier || !ctx.tiers.some((t) => t.id === tier.id)) {
        throw new AppError('VALIDATION_FAILED', 'One of the selected prices is not currently in effect', {
          fields: { [`items.${i}.pricingId`]: ['Not in effect'] },
        });
      }
      const surcharge = q.areaId ? (await this.pricing.coverageSurcharge(tier.serviceId, q.areaId))?.surchargeMinor : 0;
      const line = priceLine({
        tier,
        quantity: input.quantity,
        discounts: ctx.discounts,
        at: now,
        surchargeMinor: surcharge,
        code: dto.discountCode,
      });
      items.push({ ...toItem(line, tier.serviceId, i), description: input.description ?? line.description });
    }
    const sums = totals(items);
    const updated = unwrap(
      await this.quotations.update(id, dto.version, {
        subtotalMinor: sums.subtotalMinor,
        discountMinor: sums.discountMinor,
      }),
      'Quotation',
      id,
    );
    await this.quotations.replaceItems(id, items);
    await this.activity.add(
      { quotationId: id },
      {
        kind: 'system',
        body: `Priced: ${(q.totalMinor / 100).toFixed(2)} → ${(sums.totalMinor / 100).toFixed(2)} ${q.currency}`,
        authorId: currentActor().id,
        meta: {
          previousItems: q.items.map((it) => ({
            description: it.description,
            lineTotalMinor: it.lineTotalMinor,
            snapshot: it.snapshot,
          })),
        },
      },
    );
    return updated;
  }

  /** BUSINESS-RULES #3: explicit re-price at today's prices, keeping the same lines. */
  async reprice(id: string, version: number): Promise<Quotation> {
    const q = await this.quotations.findById(id);
    if (!q) throw AppError.notFound('Quotation', id);
    const lines = q.items.filter((i) => i.pricingId);
    if (q.channel === 'website_quote')
      throw new AppError('VALIDATION_FAILED', 'Website quotes are priced by the quote estimator. Edit the line items instead.');
    if (lines.length === 0) throw new AppError('VALIDATION_FAILED', 'Nothing to re-price');
    // Re-resolve each line to the tier currently in effect for the same tier code.
    const now = this.clock.now();
    const ctx = await this.pricing.pricingContext([...new Set(lines.map((l) => l.serviceId!).filter(Boolean))], now);
    const mapped = lines.map((l) => {
      const code = (l.snapshot as { tier?: { tierCode?: string } } | null)?.tier?.tierCode;
      const tier = resolveActiveTier(
        ctx.tiers.filter((t) => t.serviceId === l.serviceId),
        now,
        code,
      );
      if (!tier) throw new AppError('VALIDATION_FAILED', `No current price for "${l.description}"`);
      return { pricingId: tier.id, quantity: l.quantity, description: l.description };
    });
    return this.setItems(id, { version, items: mapped });
  }

  async remove(id: string, version: number): Promise<void> {
    unwrap(await this.quotations.update(id, version, { deletedAt: this.clock.now() }), 'Quotation', id);
  }

  async pdf(id: string): Promise<{ filename: string; body: Buffer }> {
    const q = await this.quotations.findById(id);
    if (!q) throw AppError.notFound('Quotation', id);
    const body = await this.documents.quotationPdf({ ...q, items: q.items });
    return { filename: `${q.reference}.pdf`, body };
  }

  statusCounts(): Promise<Record<QuotationStatus, number>> {
    return this.quotations.statusCounts();
  }

  /** CSV export of the current filter (max 5,000 rows), RFC 4180 + formula-injection safe. */
  async exportCsv(q: ListQuotationsQueryDto): Promise<string> {
    const header = [
      'reference',
      'status',
      'submitted_at',
      'customer_name',
      'email',
      'phone',
      'postcode',
      'total',
      'currency',
      'valid_until',
    ];
    const rows: string[][] = [];
    for (let page = 1; page <= 50; page++) {
      const r = await this.quotations.list(
        {
          q: q.q,
          status: q.status,
          serviceId: q.serviceId,
          assignedTo: q.assignedTo,
          channel: q.channel,
          from: q.from ? new Date(q.from) : undefined,
          to: q.to ? new Date(q.to) : undefined,
        },
        { page, pageSize: 100, sort: 'submitted_at', dir: 'desc' },
      );
      for (const x of r.items) {
        rows.push([
          x.reference,
          x.status,
          x.submittedAt.toISOString(),
          x.customerName,
          x.email ?? '',
          x.phone ?? '',
          x.postcode ?? '',
          (x.totalMinor / 100).toFixed(2),
          x.currency,
          x.validUntil ?? '',
        ]);
      }
      if (page * 100 >= r.total) break;
    }
    const cell = (v: string) => {
      const safe = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
      return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
    };
    return [header, ...rows].map((r) => r.map(cell).join(',')).join('\r\n');
  }
}
