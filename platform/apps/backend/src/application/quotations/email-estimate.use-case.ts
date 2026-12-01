import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  buildEstimateEmailSchema,
  calculateEstimate,
  formatRange,
  quoteEstimatorSchema,
  type QuoteEstimator,
} from '@nxtgen/shared-types';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type PricingRepository } from '../../domain/services/pricing.repository';
import { type SiteRepository } from '../../domain/site/site.repository';
import { AppError } from '../../shared/errors/app-error';
import { LeadUseCases } from '../leads/lead.use-cases';
import { PORTS } from '../ports/port.tokens';
import { type EventPublisher } from '../ports/event-publisher.port';
import { SPAM_GUARD, SpamGuard } from '../ports/spam-guard.port';
import { greetingName } from './greeting-name';

const pounds = (n: number) => Math.round(n * 100);

/**
 * "Email me my estimate" from the instant quote wizard, for visitors not ready to request a survey.
 * Spam checks → validation against the admin settings → server-side price (the browser's figure is
 * never trusted) → a lead for the team (dedupe applies) → estimate.emailed event, whose fixed
 * template the outbox sends. No quotation is created: the visitor hasn't asked for one yet.
 */
@Injectable()
export class EmailEstimateUseCase {
  private readonly log = new Logger(EmailEstimateUseCase.name);

  constructor(
    @Inject(REPOSITORIES.pricing) private readonly pricing: PricingRepository,
    @Inject(REPOSITORIES.site) private readonly site: SiteRepository,
    @Inject(PORTS.events) private readonly events: EventPublisher,
    @Inject(SPAM_GUARD) private readonly spam: SpamGuard,
    private readonly leads: LeadUseCases,
  ) {}

  private async config(): Promise<QuoteEstimator> {
    const parsed = quoteEstimatorSchema.safeParse((await this.site.getQuoteEstimator())?.data);
    if (!parsed.success) throw new AppError('INTERNAL', 'The online quote is temporarily unavailable. Please call us.');
    return parsed.data;
  }

  async execute(body: unknown): Promise<{ sent: true }> {
    const cfg = await this.config();
    const result = buildEstimateEmailSchema(cfg).safeParse(body);
    if (!result.success) {
      const fields: Record<string, string[]> = {};
      for (const i of result.error.issues) (fields[i.path.join('.') || 'form'] ??= []).push(i.message);
      throw new AppError('VALIDATION_FAILED', 'Please check the highlighted fields', { fields });
    }
    const req = result.data;

    // Bots get the same answer as people, so they can't tell they were filtered.
    if ((await this.spam.check({ honeypot: req.website, startedAt: req.startedAt })) === 'silent_drop') {
      this.log.warn('dropped bot submission for email-estimate');
      return { sent: true };
    }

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

    const f = cfg.form;
    const building = f.buildingTypes[req.propertyType].find((b) => b.value === req.building)?.label ?? req.building;
    const size = f.propertySizes[req.propertyType].find((s) => s.value === req.size)?.label ?? req.size;
    const install = formatRange(estimate.installRange);
    const annual = estimate.annualRange ? formatRange(estimate.annualRange) : null;
    const system = cfg.unitTypes[req.options.unitType]?.label ?? req.options.unitType;
    const summary = [
      `${req.propertyType === 'commercial' ? 'Business' : 'Home'} · ${building} · ${size}`,
      `${estimate.rooms.length} room${estimate.rooms.length === 1 ? '' : 's'} · ${system}`,
      `${estimate.indoorUnitCount} indoor / ${estimate.systemCount} outdoor unit${estimate.systemCount === 1 ? '' : 's'} · ${estimate.totalKw} kW`,
    ];

    const service =
      (await this.pricing.findServiceRef(req.propertyType === 'commercial' ? 'commercial' : 'installation')) ??
      (await this.pricing.findServiceRef('installation'));

    const { lead } = await this.leads.capture({
      fullName: req.contact.firstName,
      email: req.contact.email,
      phone: null,
      postcode: null,
      source: 'quote_form',
      message: [
        `Asked for their estimate by email before finishing the online quote.`,
        `Estimate: ${install}${annual ? ` (+ maintenance ${annual}/yr)` : ''}`,
        ...summary,
      ].join('\n'),
      attribution: { ...(req.attribution ?? {}), form: 'website-quote-email-estimate' },
      serviceId: service?.id ?? null,
      estimatedValueMinor: pounds(estimate.installRange[0]),
      activityLabel: `Estimate emailed (${install})`,
    });

    await this.events.publish({
      topic: 'estimate.emailed',
      aggregateType: 'lead',
      aggregateId: lead.id,
      payload: {
        to: req.contact.email,
        greetingName: greetingName(req.contact.firstName),
        install,
        annual,
        vat: cfg.pricesIncludeVat ? 'inc. VAT' : 'plus VAT',
        summary,
        notes: estimate.notes,
      },
    });
    return { sent: true };
  }
}
