import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  buildQuoteRequestSchema,
  calculateEstimate,
  formatRange,
  quoteEstimatorSchema,
  type QuoteEstimator,
  type QuoteRequest,
} from '@nxtgen/shared-types';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type ActivityRepository } from '../../domain/activity/activity.repository';
import { type NewQuotationItem, type QuotationRepository } from '../../domain/quotations/quotation.repository';
import { type PricingRepository } from '../../domain/services/pricing.repository';
import { type SiteRepository } from '../../domain/site/site.repository';
import { AppError } from '../../shared/errors/app-error';
import { LeadUseCases } from '../leads/lead.use-cases';
import { requestMeta } from '../shared/request-meta';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { type EventPublisher } from '../ports/event-publisher.port';
import { type Hasher } from '../ports/hasher.port';
import { SPAM_GUARD, SpamGuard } from '../ports/spam-guard.port';

const pounds = (n: number) => Math.round(n * 100);

/**
 * The website's instant quote wizard → a quotation in Sales.
 * One transaction: spam checks → validation against the admin-configured form → server-side price
 * (the browser's figure is never trusted) → lead dedupe → quotation with line items, channel and
 * assignee (routing rule) → timeline note → events (bell notification, office + assignee emails).
 */
@Injectable()
export class SubmitWebsiteQuoteUseCase {
  private readonly log = new Logger(SubmitWebsiteQuoteUseCase.name);

  constructor(
    @Inject(REPOSITORIES.quotations) private readonly quotations: QuotationRepository,
    @Inject(REPOSITORIES.pricing) private readonly pricing: PricingRepository,
    @Inject(REPOSITORIES.site) private readonly site: SiteRepository,
    @Inject(REPOSITORIES.activity) private readonly activity: ActivityRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(PORTS.events) private readonly events: EventPublisher,
    @Inject(PORTS.hasher) private readonly hasher: Hasher,
    @Inject(SPAM_GUARD) private readonly spam: SpamGuard,
    private readonly leads: LeadUseCases,
  ) {}

  private async config(): Promise<QuoteEstimator> {
    const stored = await this.site.getQuoteEstimator();
    const parsed = quoteEstimatorSchema.safeParse(stored?.data);
    if (!parsed.success) throw new AppError('INTERNAL', 'The online quote is temporarily unavailable. Please call us.');
    return parsed.data;
  }

  async execute(body: unknown) {
    const cfg = await this.config();
    const result = buildQuoteRequestSchema(cfg).safeParse(body);
    if (!result.success) {
      const fields: Record<string, string[]> = {};
      for (const i of result.error.issues) (fields[i.path.join('.') || 'form'] ??= []).push(i.message);
      throw new AppError('VALIDATION_FAILED', 'Please check the highlighted fields', { fields });
    }
    const req: QuoteRequest = result.data;

    const verdict = await this.spam.check({ honeypot: req.website, startedAt: req.startedAt });
    if (verdict === 'silent_drop') {
      this.log.warn('dropped bot submission for the website quote');
      return {
        reference: 'Q-RECEIVED',
        title: cfg.form.successTitle,
        message: cfg.form.successMessage,
        estimate: null,
      };
    }

    // Authoritative price, from the current settings.
    const estimate = calculateEstimate(cfg, {
      propertyType: req.propertyType,
      unit: req.unit,
      rooms: req.rooms,
      ...req.options,
    });
    if (!estimate.installRange)
      throw new AppError('VALIDATION_FAILED', 'Add the size of at least one room', {
        fields: { rooms: ['Add the size of at least one room'] },
      });
    const [minGBP, maxGBP] = estimate.installRange;

    const c = req.contact;
    const customerName = [c.firstName, c.lastName].filter(Boolean).join(' ');
    const email = c.email || null;
    const phone = c.phone || null;
    const postcode = c.postcode ? c.postcode.toUpperCase().replace(/^(.+?)\s*(\d[A-Z]{2})$/, '$1 $2') : null;
    const f = cfg.form;
    const building = f.buildingTypes[req.propertyType].find((b) => b.value === req.building)?.label ?? req.building;
    const size = f.propertySizes[req.propertyType].find((s) => s.value === req.size)?.label ?? req.size;
    const callback = f.callbackTimes.find((t) => t.value === c.callbackTime)?.label ?? '';

    const service =
      (await this.pricing.findServiceRef(req.propertyType === 'commercial' ? 'commercial' : 'installation')) ??
      (await this.pricing.findServiceRef('installation'));
    const area = postcode ? await this.pricing.findAreaForPostcode(postcode) : null;

    // Routing rule (Quote estimator → Who handles new requests).
    let assignee: { id: string; fullName: string } | null = null;
    if (cfg.routing.mode === 'person' && cfg.routing.personId)
      assignee = await this.quotations.findAssignable(cfg.routing.personId);
    else if (cfg.routing.mode === 'round_robin') assignee = await this.quotations.nextRoundRobinAssignee();

    const summary = [
      `Website quote: ${formatRange(estimate.installRange)}${estimate.annualRange ? ` (+ maintenance ${formatRange(estimate.annualRange)}/yr)` : ''}`,
      `${req.propertyType === 'commercial' ? 'Business' : 'Home'} · ${building} · ${size}`,
      `${estimate.rooms.length} room(s), ${estimate.totalKw} kW, ${estimate.indoorUnitCount} indoor / ${estimate.systemCount} outdoor unit(s)`,
      callback ? `Best time to call: ${callback}` : '',
      c.notes ? `Notes: ${c.notes}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    const { lead } = await this.leads.capture({
      fullName: customerName,
      email,
      phone,
      postcode,
      message: summary,
      source: 'quote_form',
      attribution: { ...(req.attribution ?? {}), form: 'website-quote' },
      serviceId: service?.id ?? null,
      areaId: area?.id ?? null,
      inServiceArea: postcode ? !!area : null,
      estimatedValueMinor: pounds(minGBP),
      activityLabel: `Website quote request (${formatRange(estimate.installRange)})`,
      eventMeta: { viaQuotation: true },
    });

    // Line items carry the lower figure; the full range is kept in the snapshot.
    const items: NewQuotationItem[] = estimate.lines.map((l, i) => ({
      serviceId: service?.id ?? null,
      pricingId: null,
      description: l.label,
      quantity: 1,
      unit: 'fixed',
      unitAmountMinor: pounds(l.range[0]),
      discountMinor: 0,
      lineTotalMinor: pounds(l.range[0]),
      snapshot: { source: 'quote_estimator', range: l.range },
      sortOrder: i,
    }));
    const linesMin = estimate.lines.reduce((n, l) => n + l.range[0], 0);
    if (minGBP > linesMin)
      items.push({
        serviceId: service?.id ?? null,
        pricingId: null,
        description: 'Minimum installation price adjustment',
        quantity: 1,
        unit: 'fixed',
        unitAmountMinor: pounds(minGBP - linesMin),
        discountMinor: 0,
        lineTotalMinor: pounds(minGBP - linesMin),
        snapshot: { source: 'quote_estimator', minimumInstallPrice: cfg.minimumInstallPrice },
        sortOrder: items.length,
      });

    const meta = requestMeta();
    const quotation = await this.quotations.create(
      {
        formId: null,
        formVersionId: null,
        leadId: lead.id,
        serviceId: service?.id ?? null,
        areaId: area?.id ?? null,
        channel: 'website_quote',
        assignedTo: assignee?.id ?? null,
        customerName,
        email,
        phone,
        postcode,
        message: c.notes ?? '',
        answers: {
          property: { type: req.propertyType, building, size },
          unit: req.unit,
          rooms: req.rooms,
          options: req.options,
          callbackTime: callback,
          estimate: {
            installMin: minGBP,
            installMax: maxGBP,
            annualMin: estimate.annualRange?.[0] ?? null,
            annualMax: estimate.annualRange?.[1] ?? null,
            totalKw: estimate.totalKw,
            indoorUnits: estimate.indoorUnitCount,
            systems: estimate.systemCount,
            rooms: estimate.rooms,
            notes: estimate.notes,
            pricesIncludeVat: cfg.pricesIncludeVat,
          },
        } as never,
        attachments: [],
        currency: 'GBP',
        subtotalMinor: items.reduce((n, i) => n + i.lineTotalMinor, 0),
        discountMinor: 0,
        attribution: req.attribution ?? {},
        submittedAt: this.clock.now(),
        ipHash: this.hasher.hashIp(meta.ip),
        userAgent: meta.userAgent?.slice(0, 400) ?? null,
      },
      items,
    );

    await this.activity.add(
      { quotationId: quotation.id },
      {
        kind: 'system',
        body: `Website quote ${formatRange(estimate.installRange)}. ${assignee ? `Assigned to ${assignee.fullName} (${cfg.routing.mode === 'round_robin' ? 'rotation' : 'routing rule'}).` : 'Not assigned yet.'}${postcode && !area ? ' Postcode is outside the areas you cover.' : ''}`,
        meta: { channel: 'website_quote', routing: cfg.routing.mode },
      },
    );
    await this.events.publish({
      topic: 'quotation.submitted',
      aggregateType: 'quotation',
      aggregateId: quotation.id,
      payload: {
        quotationId: quotation.id,
        reference: quotation.reference,
        channel: 'website_quote',
        customerName,
        email,
        phone,
        totalMinor: pounds(minGBP),
        maxMinor: pounds(maxGBP),
        assigneeName: assignee?.fullName ?? null,
      },
    });
    if (assignee)
      await this.events.publish({
        topic: 'quotation.assigned',
        aggregateType: 'quotation',
        aggregateId: quotation.id,
        payload: {
          assigneeId: assignee.id,
          label: `Website quote ${quotation.reference} (${customerName})`,
          path: `/quotations/${quotation.id}`,
        },
      });

    return {
      reference: quotation.reference,
      title: cfg.form.successTitle,
      message: cfg.form.successMessage,
      estimate: {
        min: minGBP,
        max: maxGBP,
        annualMin: estimate.annualRange?.[0] ?? null,
        annualMax: estimate.annualRange?.[1] ?? null,
      },
    };
  }
}
