import { Inject, Injectable, Logger } from '@nestjs/common';
import type { Answers, FileAnswer } from '@nxtgen/shared-types';
import { validateSubmission, type AnswerValue, type FieldMapping, type FormSchema } from '@nxtgen/shared-types';
import { assertVersionAcceptable } from '../../domain/forms/form';
import { normalizeEmail, normalizePhone } from '../../domain/leads/lead';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type FormRepository } from '../../domain/forms/form.repository';
import { type QuotationRepository } from '../../domain/quotations/quotation.repository';
import { type PricingRepository } from '../../domain/services/pricing.repository';
import { ENV, type Env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/app-error';
import { requestMeta } from '../shared/request-meta';
import { websiteAttribution } from '../shared/attribution';
import { UploadUseCases } from '../uploads/uploads.use-cases';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { type EventPublisher } from '../ports/event-publisher.port';
import { type Hasher } from '../ports/hasher.port';
import type { SubmitFormDto } from '../forms/forms.dto';
import { SPAM_GUARD, SpamGuard } from '../ports/spam-guard.port';

/** The answer of the field mapped to `target` (first value for multi-choice), or null. */
export function mapped(schema: FormSchema, values: Record<string, AnswerValue>, target: FieldMapping): string | null {
  const field = schema.fields.find((f) => f.mapsTo === target);
  const v = field ? values[field.key] : undefined;
  if (v === undefined || v === null || v === '') return null;
  return Array.isArray(v) ? String(v[0] ?? '') || null : String(v);
}

const fieldKey = (schema: FormSchema, target: FieldMapping) => schema.fields.find((f) => f.mapsTo === target)?.key;

/**
 * A customer submits the Owner's quotation form on the website (spec §3.1). One transaction:
 * spam checks → form version check → server-side validation → uploads check → quotation (New) → outbox.
 */
@Injectable()
export class SubmitQuotationUseCase {
  private readonly log = new Logger(SubmitQuotationUseCase.name);

  constructor(
    @Inject(REPOSITORIES.forms) private readonly forms: FormRepository,
    @Inject(REPOSITORIES.quotations) private readonly quotations: QuotationRepository,
    @Inject(REPOSITORIES.pricing) private readonly pricing: PricingRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(PORTS.events) private readonly events: EventPublisher,
    @Inject(PORTS.hasher) private readonly hasher: Hasher,
    @Inject(SPAM_GUARD) private readonly spam: SpamGuard,
    @Inject(ENV) private readonly env: Env,
    private readonly uploads: UploadUseCases,
  ) {}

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

    const message = submitted.schema.successMessage ?? form.successMessage;
    if (verdict === 'silent_drop') {
      this.log.warn(`dropped bot submission for form ${formKey}`);
      return { reference: 'Q-RECEIVED', message };
    }

    const v = result.values;
    const schema = submitted.schema;
    const email = mapped(schema, v, 'email');
    const phone = mapped(schema, v, 'phone');
    const phoneE164 = normalizePhone(phone);
    if (!phoneE164 && !normalizeEmail(email)) {
      const fields: Record<string, string[]> = {};
      const phoneField = fieldKey(schema, 'phone');
      const emailField = fieldKey(schema, 'email');
      if (phoneField) fields[phoneField] = ['Enter a valid UK phone number, e.g. 07700 900123'];
      if (emailField) fields[emailField] = ['Enter a valid email address'];
      throw new AppError('VALIDATION_FAILED', 'We need a phone number or an email address to reach you', { fields });
    }

    // A choice that names an active service links the quotation to it; anything else stays in the answers.
    const serviceRef = mapped(schema, v, 'service_id');
    const service = serviceRef ? await this.pricing.findServiceRef(serviceRef) : null;
    const postcode = mapped(schema, v, 'postcode');

    const meta = requestMeta();
    const quotation = await this.quotations.create({
      source: 'form',
      formId: form.id,
      formVersionId: submitted.id,
      customerName: (mapped(schema, v, 'customer_name') ?? 'Website visitor').slice(0, 160),
      email,
      phone,
      phoneE164,
      addressLine: (mapped(schema, v, 'address_line') ?? '').slice(0, 300),
      postcode: postcode?.toUpperCase() ?? null,
      serviceId: service?.status === 'active' ? service.id : null,
      message: mapped(schema, v, 'message') ?? '',
      answers: v,
      attachments: schema.fields
        .filter((f) => f.type === 'file')
        .flatMap((f) => ((v[f.key] as FileAnswer[] | null) ?? []).map((file) => ({ fieldKey: f.key, ...file }))),
      attribution: {
        ...websiteAttribution(dto.attribution, this.env, formKey),
        formVersion: String(submitted.versionNo),
      },
      submittedAt: now,
      ipHash: this.hasher.hashIp(meta.ip),
      userAgent: meta.userAgent?.slice(0, 400) ?? null,
    });

    await this.events.publish({
      topic: 'quotation.submitted',
      aggregateType: 'quotation',
      aggregateId: quotation.id,
      payload: {
        quotationId: quotation.id,
        reference: quotation.reference,
        customerName: quotation.customerName,
        email,
        phone,
        postcode: quotation.postcode,
      },
    });

    return { reference: quotation.reference, message };
  }
}
