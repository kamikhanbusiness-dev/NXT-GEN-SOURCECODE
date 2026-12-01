import { Injectable } from '@nestjs/common';
import type { Insertable, Selectable } from 'kysely';
import type { DB } from '../database/db.types';
import { sql } from 'kysely';
import type { FieldWrite, FormRepository } from '../../../domain/forms/form.repository';
import type { Versioned } from '../../../domain/shared/repository';
import type { FormField, FormVersion, QuotationForm } from '../../../domain/forms/form';
import { Database } from '../database/database';
import { defined, json, versionedUpdate } from './repository.helpers';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const toForm = (r: Selectable<DB['quotation_forms']>): QuotationForm => ({
  id: r.id,
  key: r.key,
  name: r.name,
  description: r.description,
  successMessage: r.success_message,
  currentVersionId: r.current_version_id,
  isActive: r.is_active,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  version: r.version,
});

const toField = (r: Selectable<DB['quotation_form_fields']>): FormField => ({
  id: r.id,
  formId: r.form_id,
  key: r.key,
  label: r.label,
  type: r.type,
  placeholder: r.placeholder,
  helpText: r.help_text,
  options: (r.options ?? []) as unknown as FormField['options'],
  validation: (r.validation ?? {}) as FormField['validation'],
  conditions: r.conditions as FormField['conditions'],
  mapsTo: r.maps_to as FormField['mapsTo'],
  width: r.width as FormField['width'],
  sortOrder: r.sort_order,
  isPublished: r.is_published,
  version: r.version,
});

const toVersion = (r: Selectable<DB['quotation_form_versions']>): FormVersion => ({
  id: r.id,
  formId: r.form_id,
  versionNo: r.version_no,
  schema: r.schema as unknown as FormVersion['schema'],
  checksum: r.checksum,
  changelog: r.changelog,
  publishedAt: r.published_at,
  publishedBy: r.published_by,
});

const fieldColumns = (d: FieldWrite) =>
  defined({
    key: d.key,
    label: d.label,
    type: d.type,
    placeholder: d.placeholder,
    help_text: d.helpText,
    options: d.options === undefined ? undefined : json(d.options),
    validation: d.validation === undefined ? undefined : json(d.validation),
    conditions: d.conditions === undefined ? undefined : d.conditions === null ? null : json(d.conditions),
    maps_to: d.mapsTo,
    width: d.width,
    sort_order: d.sortOrder,
    is_published: d.isPublished,
  });

@Injectable()
export class KyselyFormRepository implements FormRepository {
  constructor(private readonly database: Database) {}

  async listForms() {
    const rows = await this.database.db
      .selectFrom('quotation_forms as f')
      .selectAll('f')
      .select((eb) => [
        eb
          .selectFrom('quotation_form_fields')
          .select((e) => e.fn.countAll<number>().as('n'))
          .whereRef('form_id', '=', 'f.id')
          .as('field_count'),
        eb
          .selectFrom('quotation_form_versions')
          .select((e) => e.fn.max('version_no').as('v'))
          .whereRef('form_id', '=', 'f.id')
          .as('latest_version_no'),
      ])
      .where('f.deleted_at', 'is', null)
      .orderBy('f.name')
      .execute();
    return rows.map((r) => ({
      ...toForm(r),
      fieldCount: Number(r.field_count ?? 0),
      latestVersionNo: r.latest_version_no === null ? null : Number(r.latest_version_no),
    }));
  }

  async findForm(idOrKey: string): Promise<QuotationForm | null> {
    const row = await this.database.db
      .selectFrom('quotation_forms')
      .selectAll()
      .where(UUID_RE.test(idOrKey) ? 'id' : 'key', '=', idOrKey)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row ? toForm(row) : null;
  }

  async createForm(
    data: Pick<QuotationForm, 'key' | 'name' | 'description' | 'successMessage'>,
  ): Promise<QuotationForm> {
    const row = await this.database.db
      .insertInto('quotation_forms')
      .values({ key: data.key, name: data.name, description: data.description, success_message: data.successMessage })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toForm(row);
  }

  updateForm(
    id: string,
    expectedVersion: number,
    patch: Partial<Pick<QuotationForm, 'name' | 'description' | 'successMessage' | 'isActive' | 'currentVersionId'>>,
  ): Promise<Versioned<QuotationForm>> {
    return versionedUpdate(
      this.database.db,
      'quotation_forms',
      id,
      expectedVersion,
      defined({
        name: patch.name,
        description: patch.description,
        success_message: patch.successMessage,
        is_active: patch.isActive,
        current_version_id: patch.currentVersionId,
      }),
      toForm,
    );
  }

  async listFields(formId: string): Promise<FormField[]> {
    const rows = await this.database.db
      .selectFrom('quotation_form_fields')
      .selectAll()
      .where('form_id', '=', formId)
      .orderBy('sort_order')
      .orderBy('key')
      .execute();
    return rows.map(toField);
  }

  async findField(id: string): Promise<FormField | null> {
    const row = await this.database.db
      .selectFrom('quotation_form_fields')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    return row ? toField(row) : null;
  }

  async createField(formId: string, data: FieldWrite & Pick<FormField, 'key' | 'label' | 'type'>): Promise<FormField> {
    const sortOrder = data.sortOrder ?? (await this.nextSortOrder(formId));
    const row = await this.database.db
      .insertInto('quotation_form_fields')
      .values({ form_id: formId, ...fieldColumns({ ...data, sortOrder }) } as Insertable<DB['quotation_form_fields']>)
      .returningAll()
      .executeTakeFirstOrThrow();
    return toField(row);
  }

  private async nextSortOrder(formId: string): Promise<number> {
    const r = await this.database.db
      .selectFrom('quotation_form_fields')
      .select((eb) => eb.fn.max('sort_order').as('m'))
      .where('form_id', '=', formId)
      .executeTakeFirst();
    return (Number(r?.m ?? 0) || 0) + 10;
  }

  updateField(id: string, expectedVersion: number, patch: FieldWrite): Promise<Versioned<FormField>> {
    return versionedUpdate(
      this.database.db,
      'quotation_form_fields',
      id,
      expectedVersion,
      fieldColumns(patch),
      toField,
    );
  }

  async deleteField(id: string): Promise<boolean> {
    const r = await this.database.db.deleteFrom('quotation_form_fields').where('id', '=', id).executeTakeFirst();
    return Number(r.numDeletedRows) > 0;
  }

  async reorderFields(formId: string, order: { id: string; sortOrder: number }[]): Promise<void> {
    for (const o of order) {
      await this.database.db
        .updateTable('quotation_form_fields')
        .set({ sort_order: o.sortOrder })
        .where('id', '=', o.id)
        .where('form_id', '=', formId)
        .execute();
    }
  }

  async latestVersion(formId: string): Promise<FormVersion | null> {
    const row = await this.database.db
      .selectFrom('quotation_form_versions')
      .selectAll()
      .where('form_id', '=', formId)
      .orderBy('version_no', 'desc')
      .limit(1)
      .executeTakeFirst();
    return row ? toVersion(row) : null;
  }

  async findVersion(id: string): Promise<FormVersion | null> {
    const row = await this.database.db
      .selectFrom('quotation_form_versions')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    return row ? toVersion(row) : null;
  }

  async listVersions(formId: string): Promise<FormVersion[]> {
    const rows = await this.database.db
      .selectFrom('quotation_form_versions')
      .selectAll()
      .where('form_id', '=', formId)
      .orderBy('version_no', 'desc')
      .execute();
    return rows.map(toVersion);
  }

  async insertVersion(v: Omit<FormVersion, 'id' | 'publishedAt'>): Promise<FormVersion> {
    const row = await this.database.db
      .insertInto('quotation_form_versions')
      .values({
        form_id: v.formId,
        version_no: v.versionNo,
        schema: json(v.schema),
        checksum: v.checksum,
        changelog: v.changelog,
        published_by: v.publishedBy,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toVersion(row);
  }

  async isKeyPublished(formId: string, key: string): Promise<boolean> {
    const row = await this.database.db
      .selectFrom('quotation_form_versions')
      .select('id')
      .where('form_id', '=', formId)
      .where(sql<boolean>`schema -> 'fields' @> ${json([{ key }])}::jsonb`)
      .limit(1)
      .executeTakeFirst();
    return !!row;
  }
}
