import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Answers, FileAnswer } from '@nxtgen/shared-types';
import { validateSubmission, type AnswerValue, type FieldMapping, type FormSchema } from '@nxtgen/shared-types';
import { assertVersionAcceptable } from '../../domain/forms/form';
import { priceLine, resolveActiveTier, type PricedLine } from '../../domain/services/pricing';
import { totals } from '../../domain/quotations/quotation';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type ActivityRepository } from '../../domain/activity/activity.repository';
import { type FormRepository } from '../../domain/forms/form.repository';
import { type QuotationRepository } from '../../domain/quotations/quotation.repository';
import { type PricingRepository } from '../../domain/services/pricing.repository';
import { ENV, type Env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/app-error';
import { LeadUseCases } from '../leads/lead.use-cases';
import { requestMeta } from '../shared/request-meta';
import { UploadUseCases } from '../uploads/uploads.use-cases';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { type EventPublisher } from '../ports/event-publisher.port';
import { type Hasher } from '../ports/hasher.port';
import type { SubmitFormDto } from '../forms/forms.dto';
import { SPAM_GUARD, SpamGuard } from '../ports/spam-guard.port';
import { toItem } from './quotation-item.mapper';

export function mapped(schema: FormSchema, values: Record<string, AnswerValue>, target: FieldMapping): string | null {
  const field = schema.fields.find((f) => f.mapsTo === target);
  const v = field ? values[field.key] : undefined;
  if (v === undefined || v === null || v === '') return null;
  return Array.isArray(v) ? String(v[0] ?? '') || null : String(v);
}

@Injectable()
export class SubmitQuotationUseCase {
  private readonly log = new Logger(SubmitQuotationUseCase.name);

  constructor(
    @Inject(REPOSITORIES.forms) private readonly forms: FormRepository,
    @Inject(REPOSITORIES.quotations) private readonly quotations: QuotationRepository,
    @Inject(REPOSITORIES.pricing) private readonly pricing: PricingRepository,
    @Inject(REPOSITORIES.activity) private readonly activity: ActivityRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(PORTS.events) private readonly events: EventPublisher,
    @Inject(PORTS.hasher) private readonly hasher: Hasher,
    @Inject(SPAM_GUARD) private readonly spam: SpamGuard,
    @Inject(ENV) private readonly env: Env,
    private readonly leads: LeadUseCases,
    private readonly uploads: UploadUseCases,
  ) {}

  /**
   * Public submission (BUSINESS-RULES #3, #4, #5, #11, #12). One transaction:
   * spam checks → version check → schema validation → lead dedupe → priced snapshot → quotation → outbox.
   */
  async execute(formKey: string, dto: SubmitFormDto) {
    const verdict = await this.spam.check({
      honeypot: dto.website,
      startedAt: dto.startedAt,
      captchaToken: dto.captchaToken,
    });
    const now = this.clock.now();

    const form = await this.forms.findForm(formKey);
    if (!form || !form.isActive || !form.currentVersionId)
      throw new AppError('FORM_NOT_PUBLISHED', `Form "${formKey}" is not accepting submissions`);
    const [submitted, current] = await Promise.all([
      this.forms.findVersion(dto.versionId),
      this.forms.findVersion(form.currentVersionId),
    ]);
    if (!submitted || submitted.formId !== form.id || !current)
      throw new AppError('FORM_VERSION_STALE', 'Unknown form version', { currentVersionId: form.currentVersionId });
    assertVersionAcceptable(submitted, current, this.env.FORM_VERSION_GRACE_HOURS, now);

    const result = validateSubmission(submitted.schema, dto.answers as Answers, { today: this.clock.today() });
    if (!result.valid)
      throw new AppError('VALIDATION_FAILED', 'Please check the highlighted fields', { fields: result.errors });
    await this.uploads.verifySubmittedFiles(submitted.schema, result.values);

    if (verdict === 'silent_drop') {
      this.log.warn(`dropped bot submission for form ${formKey}`);
      return {
        reference: 'Q-RECEIVED',
        message: submitted.schema.successMessage ?? form.successMessage,
        estimateMinor: null,
        currency: 'GBP',
      };
    }

    const v = result.values;
    const schema = submitted.schema;
    const customerName = mapped(schema, v, 'customer_name') ?? 'Website visitor';
    const email = mapped(schema, v, 'email');
    const phone = mapped(schema, v, 'phone');
    const postcode = mapped(schema, v, 'postcode');
    const message = mapped(schema, v, 'message') ?? '';
    const serviceRef = mapped(schema, v, 'service_id');
    const areaRef = mapped(schema, v, 'area_id');

    const service = serviceRef ? await this.pricing.findServiceRef(serviceRef) : null;
    if (serviceRef && (!service || service.status !== 'active')) {
      throw new AppError('VALIDATION_FAILED', 'That service is not currently available', {
        fields: { [schema.fields.find((f) => f.mapsTo === 'service_id')!.key]: ['Not available'] },
      });
    }
    const area = areaRef
      ? { id: areaRef, name: '' }
      : postcode
        ? await this.pricing.findAreaForPostcode(postcode)
        : null;

    // Indicative price snapshot (BUSINESS-RULES #3)
    let lines: PricedLine[] = [];
    let coverage: { isEnabled: boolean; surchargeMinor: number } | null = null;
    if (service) {
      const ctx = await this.pricing.pricingContext([service.id], now);
      const tier = resolveActiveTier(
        ctx.tiers.filter((t) => t.serviceId === service.id),
        now,
      );
      coverage = area ? await this.pricing.coverageSurcharge(service.id, area.id) : null;
      if (tier)
        lines = [
          priceLine({
            tier,
            discounts: ctx.discounts,
            at: now,
            surchargeMinor: coverage?.surchargeMinor,
            code: dto.discountCode,
          }),
        ];
    }
    const sums = totals(lines);
    const inServiceArea = area ? (coverage ? coverage.isEnabled : true) : postcode ? false : null;

    const { lead } = await this.leads.capture({
      fullName: customerName,
      email,
      phone,
      postcode,
      message,
      source: 'quote_form',
      attribution: { ...(dto.attribution ?? {}), form: formKey, formVersion: submitted.versionNo },
      serviceId: service?.id ?? null,
      areaId: area?.id ?? null,
      inServiceArea,
      estimatedValueMinor: sums.totalMinor,
      activityLabel: `Quote request via "${form.name}"`,
    });

    const meta = requestMeta();
    const quotation = await this.quotations.create(
      {
        formId: form.id,
        formVersionId: submitted.id,
        leadId: lead.id,
        serviceId: service?.id ?? null,
        areaId: area?.id ?? null,
        customerName,
        email,
        phone,
        postcode,
        message,
        answers: v,
        attachments: schema.fields
          .filter((f) => f.type === 'file')
          .flatMap((f) => ((v[f.key] as FileAnswer[] | null) ?? []).map((file) => ({ fieldKey: f.key, ...file }))),
        currency: lines[0]?.currency ?? 'GBP',
        subtotalMinor: sums.subtotalMinor,
        discountMinor: sums.discountMinor,
        attribution: dto.attribution ?? {},
        submittedAt: now,
        ipHash: this.hasher.hashIp(meta.ip),
        userAgent: meta.userAgent?.slice(0, 400) ?? null,
      },
      lines.map((l, i) => toItem(l, service?.id ?? null, i)),
    );

    if (inServiceArea === false) {
      await this.activity.add(
        { quotationId: quotation.id },
        { kind: 'system', body: 'Postcode is outside the configured coverage for this service' },
      );
    }
    await this.events.publish({
      topic: 'quotation.submitted',
      aggregateType: 'quotation',
      aggregateId: quotation.id,
      payload: {
        quotationId: quotation.id,
        reference: quotation.reference,
        customerName,
        email,
        phone,
        totalMinor: sums.totalMinor,
      },
    });

    return {
      reference: quotation.reference,
      message: schema.successMessage ?? form.successMessage,
      estimateMinor: lines.length ? sums.totalMinor : null,
      currency: quotation.currency,
    };
  }
}
