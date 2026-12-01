import { Inject, Injectable } from '@nestjs/common';
import type { Answers } from '@nxtgen/shared-types';
import { validateSubmission, type FormSchema, type SubmissionResult } from '@nxtgen/shared-types';
import {
  buildFormVersion,
  toFieldDefinition,
  type FormField,
  type FormVersion,
  type QuotationForm,
} from '../../domain/forms/form';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type FormRepository } from '../../domain/forms/form.repository';
import { AppError } from '../../shared/errors/app-error';
import { currentActor } from '../shared/current-actor';
import { unwrap } from '../shared/optimistic-lock';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { type EventPublisher } from '../ports/event-publisher.port';
import type { CreateFieldDto, CreateFormDto, PublishFormDto, UpdateFieldDto, UpdateFormDto } from './forms.dto';
import type { ReorderDto } from '../services/services.dto';

/** Admin side of the Dynamic Quotation Form Designer (BUSINESS-RULES #4). */
@Injectable()
export class FormDesignerUseCases {
  constructor(
    @Inject(REPOSITORIES.forms) private readonly forms: FormRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(PORTS.events) private readonly events: EventPublisher,
  ) {}

  list() {
    return this.forms.listForms();
  }

  async get(idOrKey: string) {
    const form = await this.requireForm(idOrKey);
    const [fields, latest] = await Promise.all([this.forms.listFields(form.id), this.forms.latestVersion(form.id)]);
    const allVersionsKeys = await this.lockedKeys(form.id, fields);
    return {
      ...form,
      fields: fields.map((f) => ({ ...f, keyLocked: allVersionsKeys.has(f.key) })),
      latestVersionNo: latest?.versionNo ?? null,
      hasUnpublishedChanges: this.differsFrom(latest, form, fields),
    };
  }

  async create(dto: CreateFormDto): Promise<QuotationForm> {
    if (await this.forms.findForm(dto.key))
      throw new AppError('DUPLICATE', `Form key "${dto.key}" already exists`, { fields: { key: ['Already in use'] } });
    return this.forms.createForm({
      key: dto.key,
      name: dto.name,
      description: dto.description ?? '',
      successMessage: dto.successMessage ?? 'Thanks! We will be in touch shortly.',
    });
  }

  async update(id: string, dto: UpdateFormDto): Promise<QuotationForm> {
    const { version, ...patch } = dto;
    return unwrap(await this.forms.updateForm(id, version, patch), 'Form', id);
  }

  async addField(formId: string, dto: CreateFieldDto): Promise<FormField> {
    const form = await this.requireForm(formId);
    const existing = await this.forms.listFields(form.id);
    if (existing.some((f) => f.key === dto.key)) {
      throw new AppError('DUPLICATE', `Field key "${dto.key}" already exists on this form`, {
        fields: { key: ['Already in use'] },
      });
    }
    return this.forms.createField(form.id, {
      ...dto,
      options: dto.options ?? [],
      validation: dto.validation ?? {},
      conditions: dto.conditions ?? null,
      mapsTo: dto.mapsTo ?? null,
      width: dto.width ?? 'full',
      isPublished: dto.isPublished ?? false,
    });
  }

  async updateField(fieldId: string, dto: UpdateFieldDto): Promise<FormField> {
    const field = await this.requireField(fieldId);
    const { version, ...patch } = dto;
    if (patch.key && patch.key !== field.key) {
      if (await this.forms.isKeyPublished(field.formId, field.key)) {
        throw new AppError(
          'FIELD_KEY_LOCKED',
          `"${field.key}" is used by a published version. Add a new field instead of renaming.`,
        );
      }
      const siblings = await this.forms.listFields(field.formId);
      if (siblings.some((f) => f.key === patch.key))
        throw new AppError('DUPLICATE', `Field key "${patch.key}" already exists`);
    }
    return unwrap(await this.forms.updateField(fieldId, version, patch), 'Field', fieldId);
  }

  /**
   * Fields used by a published version are unpublished (hidden from future versions), never
   * deleted, so admins can still read old submissions with their labels.
   */
  async removeField(fieldId: string): Promise<{ deleted: boolean; unpublished: boolean }> {
    const field = await this.requireField(fieldId);
    if (await this.forms.isKeyPublished(field.formId, field.key)) {
      unwrap(await this.forms.updateField(fieldId, field.version, { isPublished: false }), 'Field', fieldId);
      return { deleted: false, unpublished: true };
    }
    return { deleted: await this.forms.deleteField(fieldId), unpublished: false };
  }

  async reorder(formId: string, dto: ReorderDto): Promise<void> {
    const form = await this.requireForm(formId);
    await this.forms.reorderFields(form.id, dto.items);
  }

  /** Validates the working copy, then writes an immutable version and makes it current. */
  async publish(formId: string, dto: PublishFormDto): Promise<FormVersion> {
    const form = await this.requireForm(formId);
    const [fields, latest] = await Promise.all([this.forms.listFields(form.id), this.forms.latestVersion(form.id)]);
    const built = buildFormVersion(form, fields, latest);
    const version = await this.forms.insertVersion({
      formId: form.id,
      versionNo: built.versionNo,
      schema: built.schema,
      checksum: built.checksum,
      changelog: dto.changelog ?? '',
      publishedBy: currentActor().id,
    });
    unwrap(await this.forms.updateForm(form.id, dto.version, { currentVersionId: version.id }), 'Form', form.id);
    await this.events.publish({
      topic: 'content.published',
      aggregateType: 'quotation_form',
      aggregateId: form.id,
      payload: { formKey: form.key, versionNo: version.versionNo },
    });
    return version;
  }

  async versions(formId: string): Promise<FormVersion[]> {
    const form = await this.requireForm(formId);
    return this.forms.listVersions(form.id);
  }

  /** Live preview: validate answers against the *working copy* (draft) without publishing. */
  async previewValidate(formId: string, answers: Record<string, unknown>): Promise<SubmissionResult> {
    const form = await this.requireForm(formId);
    const fields = (await this.forms.listFields(form.id)).filter((f) => f.isPublished);
    const schema: FormSchema = {
      formKey: form.key,
      versionNo: 0,
      title: form.name,
      fields: fields.map(toFieldDefinition),
    };
    return validateSubmission(schema, answers as Answers, { today: this.clock.today() });
  }

  private async lockedKeys(formId: string, fields: FormField[]): Promise<Set<string>> {
    const versions = await this.forms.listVersions(formId);
    const keys = new Set<string>();
    for (const v of versions) for (const f of v.schema.fields) keys.add(f.key);
    return new Set(fields.map((f) => f.key).filter((k) => keys.has(k)));
  }

  private differsFrom(latest: FormVersion | null, form: QuotationForm, fields: FormField[]): boolean {
    if (!latest) return fields.some((f) => f.isPublished);
    try {
      buildFormVersion(form, fields, latest);
      return true;
    } catch (e) {
      // "Nothing has changed" → no differences; invalid definitions still count as unpublished changes.
      return !(e instanceof Error && e.message.startsWith('Nothing has changed'));
    }
  }

  private async requireForm(idOrKey: string): Promise<QuotationForm> {
    const f = await this.forms.findForm(idOrKey);
    if (!f) throw AppError.notFound('Form', idOrKey);
    return f;
  }

  private async requireField(id: string): Promise<FormField> {
    const f = await this.forms.findField(id);
    if (!f) throw AppError.notFound('Field', id);
    return f;
  }
}
