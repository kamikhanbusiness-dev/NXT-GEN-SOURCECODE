import { Inject, Injectable } from '@nestjs/common';
import { type PublishedForm } from '@nxtgen/shared-types';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type FormRepository } from '../../domain/forms/form.repository';
import { AppError } from '../../shared/errors/app-error';

/** Public read: the current published version (cached by content revision). */
@Injectable()
export class PublishedFormQuery {
  constructor(@Inject(REPOSITORIES.forms) private readonly forms: FormRepository) {}

  async byKey(key: string): Promise<PublishedForm> {
    const form = await this.forms.findForm(key);
    if (!form || !form.isActive || !form.currentVersionId)
      throw new AppError('FORM_NOT_PUBLISHED', `Form "${key}" is not published`);
    const v = await this.forms.findVersion(form.currentVersionId);
    if (!v) throw new AppError('FORM_NOT_PUBLISHED', `Form "${key}" is not published`);
    return { formId: form.id, versionId: v.id, publishedAt: v.publishedAt.toISOString(), schema: v.schema };
  }
}
