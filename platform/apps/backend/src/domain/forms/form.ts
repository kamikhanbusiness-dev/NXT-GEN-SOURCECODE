import { createHash } from 'node:crypto';
import {
  validateFormDefinition,
  type FieldConditions,
  type FieldDefinition,
  type FieldMapping,
  type FieldOption,
  type FieldType,
  type FieldValidation,
  type FormSchema,
} from '@nxtgen/shared-types';
import { DomainError } from '../shared/domain-error';

export interface QuotationForm {
  id: string;
  key: string;
  name: string;
  description: string;
  successMessage: string;
  currentVersionId: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
  version: number;
}

/** Working-copy field row (quotation_form_fields). */
export interface FormField {
  id: string;
  formId: string;
  key: string;
  label: string;
  type: FieldType;
  placeholder: string;
  helpText: string;
  options: FieldOption[];
  validation: FieldValidation;
  conditions: FieldConditions | null;
  mapsTo: FieldMapping | null;
  width: 'full' | 'half';
  sortOrder: number;
  isPublished: boolean;
  version: number;
}

export interface FormVersion {
  id: string;
  formId: string;
  versionNo: number;
  schema: FormSchema;
  checksum: string;
  changelog: string;
  publishedAt: Date;
  publishedBy: string | null;
}

export function toFieldDefinition(f: FormField): FieldDefinition {
  const def: FieldDefinition = {
    key: f.key,
    label: f.label,
    type: f.type,
    validation: f.validation ?? {},
    width: f.width,
  };
  if (f.placeholder) def.placeholder = f.placeholder;
  if (f.helpText) def.helpText = f.helpText;
  if (f.options.length) def.options = f.options;
  if (f.conditions?.rules.length) def.conditions = f.conditions;
  if (f.mapsTo) def.mapsTo = f.mapsTo;
  return def;
}

/** Stable JSON (sorted keys) so equal schemas always hash the same. */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .filter(([, v]) => v !== undefined)
      .sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

/**
 * BUSINESS-RULES #4: builds the next immutable version from the working copy.
 * Only `isPublished` fields are included, in sort order. Throws FORM_DEFINITION_INVALID with
 * every issue, so the designer can highlight them all at once.
 */
export function buildFormVersion(
  form: QuotationForm,
  fields: FormField[],
  latest: Pick<FormVersion, 'versionNo' | 'schema'> | null,
): { schema: FormSchema; checksum: string; versionNo: number } {
  const published = fields.filter((f) => f.isPublished).sort((a, b) => a.sortOrder - b.sortOrder);
  const definitions = published.map(toFieldDefinition);
  const issues = validateFormDefinition(definitions);
  if (issues.length) {
    throw new DomainError('FORM_DEFINITION_INVALID', 'The form has problems that must be fixed before publishing', {
      issues,
    });
  }
  const versionNo = (latest?.versionNo ?? 0) + 1;
  const body = {
    formKey: form.key,
    title: form.name,
    description: form.description || undefined,
    successMessage: form.successMessage,
    fields: definitions,
  };
  const canonical = canonicalJson(body);
  const checksum = createHash('sha256').update(canonical).digest('hex');
  if (latest && canonicalJson({ ...latest.schema, versionNo: undefined }) === canonical) {
    throw new DomainError('FORM_DEFINITION_INVALID', 'Nothing has changed since the last published version', {
      issues: [],
    });
  }
  return { schema: { ...body, versionNo }, checksum, versionNo };
}

/**
 * BUSINESS-RULES #5: a stale version is accepted if it was replaced recently (tab left open).
 */
export function assertVersionAcceptable(
  submitted: Pick<FormVersion, 'id' | 'formId'>,
  current: Pick<FormVersion, 'id' | 'publishedAt'>,
  graceHours: number,
  now: Date,
): void {
  if (submitted.id === current.id) return;
  const replacedAgoMs = now.getTime() - current.publishedAt.getTime();
  if (replacedAgoMs <= graceHours * 3_600_000) return;
  throw new DomainError('FORM_VERSION_STALE', 'This form has been updated. Please review it and submit again.', {
    currentVersionId: current.id,
  });
}
