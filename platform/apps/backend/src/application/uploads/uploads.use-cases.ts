import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { AnswerValue, FileAnswer, FormSchema } from '@nxtgen/shared-types';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type FormRepository } from '../../domain/forms/form.repository';
import { type QuotationRepository } from '../../domain/quotations/quotation.repository';
import { ENV, type Env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/app-error';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { type FileStorage } from '../ports/file-storage.port';
import { QUOTE_UPLOAD_PATH_RE, quoteUploadPath, safeFileName } from '../../domain/uploads/file-reference';
import type { RequestMediaUploadDto, RequestUploadDto } from './uploads.dto';
export * from './uploads.dto';

export const QUOTE_BUCKET = 'quotation-uploads';
export const MEDIA_BUCKET = 'public-media';

@Injectable()
export class UploadUseCases {
  constructor(
    @Inject(REPOSITORIES.forms) private readonly forms: FormRepository,
    @Inject(REPOSITORIES.quotations) private readonly quotations: QuotationRepository,
    @Inject(PORTS.storage) private readonly storage: FileStorage,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(ENV) private readonly env: Env,
  ) {}

  /** Public: a signed upload URL for one file of one `file` field, checked against that field's rules. */
  async requestQuoteUpload(formKey: string, dto: RequestUploadDto) {
    const form = await this.forms.findForm(formKey);
    if (!form?.isActive || !form.currentVersionId)
      throw new AppError('FORM_NOT_PUBLISHED', `Form "${formKey}" is not accepting submissions`);
    const version = await this.forms.findVersion(dto.versionId);
    if (!version || version.formId !== form.id)
      throw new AppError('FORM_VERSION_STALE', 'Unknown form version', { currentVersionId: form.currentVersionId });
    const field = version.schema.fields.find((f) => f.key === dto.fieldKey && f.type === 'file');
    if (!field)
      throw new AppError('VALIDATION_FAILED', 'This field does not accept files', {
        fields: { [dto.fieldKey]: ['Not a file field'] },
      });

    const rules = field.validation ?? {};
    const maxBytes = (rules.maxFileSizeMb ?? 10) * 1024 * 1024;
    if (dto.size > maxBytes)
      throw new AppError('VALIDATION_FAILED', `Files must be under ${rules.maxFileSizeMb ?? 10} MB`, {
        fields: { [dto.fieldKey]: ['File too large'] },
      });
    if (rules.accept?.length && !rules.accept.includes(dto.mime)) {
      throw new AppError('VALIDATION_FAILED', 'File type not allowed', {
        fields: { [dto.fieldKey]: [`Allowed: ${rules.accept.join(', ')}`] },
      });
    }

    const path = quoteUploadPath(this.clock.today().slice(0, 7), randomUUID(), dto.fileName);
    return { path, ...(await this.storage.signedUpload(QUOTE_BUCKET, path)) };
  }

  /**
   * Called by SubmitQuotation: every file answer must be a path we issued, the object must exist,
   * and its real size/type must still satisfy the field rules (the client could lie in the answer).
   */
  async verifySubmittedFiles(schema: FormSchema, values: Record<string, AnswerValue>): Promise<void> {
    for (const field of schema.fields.filter((f) => f.type === 'file')) {
      const files = (values[field.key] as FileAnswer[] | null) ?? [];
      for (const file of files) {
        if (!QUOTE_UPLOAD_PATH_RE.test(file.path))
          throw new AppError('VALIDATION_FAILED', 'Invalid file reference', {
            fields: { [field.key]: ['Upload the file again'] },
          });
        if (!this.storage.enabled) continue;
        const info = await this.storage.info(QUOTE_BUCKET, file.path);
        if (!info)
          throw new AppError('VALIDATION_FAILED', `“${file.name}” did not finish uploading`, {
            fields: { [field.key]: ['Upload the file again'] },
          });
        const maxBytes = (field.validation.maxFileSizeMb ?? 10) * 1024 * 1024;
        if (
          info.size > maxBytes ||
          (field.validation.accept?.length && info.mime && !field.validation.accept.includes(info.mime))
        ) {
          throw new AppError('VALIDATION_FAILED', `“${file.name}” is not allowed`, {
            fields: { [field.key]: ['File too large or wrong type'] },
          });
        }
      }
    }
  }

  /** Admin: short-lived link to a quotation attachment. */
  async attachmentUrl(quotationId: string, index: number) {
    const q = await this.quotations.findById(quotationId);
    if (!q) throw AppError.notFound('Quotation', quotationId);
    const file = q.attachments[index] as { path?: string } | undefined;
    if (!file?.path || !QUOTE_UPLOAD_PATH_RE.test(file.path)) throw AppError.notFound('Attachment');
    const expiresInSeconds = 120;
    return { url: await this.storage.signedDownload(QUOTE_BUCKET, file.path, expiresInSeconds), expiresInSeconds };
  }

  /** Admin: upload service images, avatars, section media to the public bucket. */
  async requestMediaUpload(dto: RequestMediaUploadDto) {
    const path = `media/${randomUUID()}/${safeFileName(dto.fileName)}`;
    const ticket = await this.storage.signedUpload(MEDIA_BUCKET, path);
    return { path, ...ticket, publicUrl: this.storage.publicUrl(MEDIA_BUCKET, path) };
  }
}
