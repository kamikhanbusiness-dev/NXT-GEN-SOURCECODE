import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  buildQuoteRequestSchema,
  calculateEstimate,
  formatRange,
  quoteEstimatorSchema,
  type QuoteEstimator,
  type QuoteRequest,
} from '@nxtgen/shared-types';
import { normalizeEmail, normalizePhone } from '../../domain/leads/lead';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type ActivityRepository } from '../../domain/activity/activity.repository';
import { type QuotationRepository } from '../../domain/quotations/quotation.repository';
import { type PricingRepository } from '../../domain/services/pricing.repository';
import { type SiteRepository } from '../../domain/site/site.repository';
import { AppError } from '../../shared/errors/app-error';
import { requestMeta } from '../shared/request-meta';
import { websiteAttribution } from '../shared/attribution';
import { ENV, type Env } from '../../shared/config/env';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { type EventPublisher } from '../ports/event-publisher.port';
import { type Hasher } from '../ports/hasher.port';
import { SPAM_GUARD, SpamGuard } from '../ports/spam-guard.port';

/**
 * The website's instant quote wizard (configured in the admin portal → Quote estimator) → a New
 * quotation in Sales. One transaction: spam checks → validation against the admin's current settings →
 * server-side price (the browser's figure is never trusted) → quotation (source website_quote) with
 * the answers and the estimate → timeline note → quotation.submitted (bell, office and customer emails).
 * The owner then reviews it like any quotation: schedule a visit, reject or expire.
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
    @Inject(ENV) private readonly env: Env,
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

    const phoneE164 = normalizePhone(phone);
    if (!phoneE164 && !normalizeEmail(email))
      throw new AppError('VALIDATION_FAILED', 'We need a phone number or an email address to reach you', {
        fields: {
          'contact.phone': ['Enter a valid UK phone number'],
          'contact.email': ['Enter a valid email address'],
        },
      });

    const service =
      (await this.pricing.findServiceRef(req.propertyType === 'commercial' ? 'commercial' : 'installation')) ??
      (await this.pricing.findServiceRef('installation'));
    const area = postcode ? await this.pricing.findAreaForPostcode(postcode) : null;

    const meta = requestMeta();
    const quotation = await this.quotations.create({
      source: 'website_quote',
      formId: null,
      formVersionId: null,
      customerName,
      email,
      phone,
      phoneE164,
      addressLine: '',
      postcode,
      serviceId: service?.status === 'active' ? service.id : null,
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
          lines: estimate.lines.map((l) => ({ label: l.label, min: l.range[0], max: l.range[1] })),
          notes: estimate.notes,
          pricesIncludeVat: cfg.pricesIncludeVat,
        },
      } as never,
      attachments: [],
      attribution: websiteAttribution(req.attribution, this.env, 'website-quote'),
      submittedAt: this.clock.now(),
      ipHash: this.hasher.hashIp(meta.ip),
      userAgent: meta.userAgent?.slice(0, 400) ?? null,
    });

    await this.activity.addSystem(
      { quotationId: quotation.id },
      [
        `Website quote: ${formatRange(estimate.installRange)}${estimate.annualRange ? ` (+ maintenance ${formatRange(estimate.annualRange)}/yr)` : ''}`,
        `${req.propertyType === 'commercial' ? 'Business' : 'Home'} · ${building} · ${size}`,
        `${estimate.rooms.length} room(s), ${estimate.totalKw} kW, ${estimate.indoorUnitCount} indoor / ${estimate.systemCount} outdoor unit(s)`,
        callback ? `Best time to call: ${callback}` : '',
        postcode && !area ? 'Postcode is outside the areas you cover.' : '',
      ]
        .filter(Boolean)
        .join('\n'),
      { source: 'website_quote' },
    );
    await this.events.publish({
      topic: 'quotation.submitted',
      aggregateType: 'quotation',
      aggregateId: quotation.id,
      payload: {
        quotationId: quotation.id,
        reference: quotation.reference,
        source: 'website_quote',
        customerName,
        email,
        phone,
        postcode,
        installMin: minGBP,
        installMax: maxGBP,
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
