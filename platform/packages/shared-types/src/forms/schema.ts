/**
 * Dynamic quotation form schema. A published `quotation_form_versions.schema`
 * is exactly a `FormSchema`. The landing page renders it; the backend validates
 * submissions against it with `validateSubmission` (./validate.ts).
 */

export const FIELD_TYPES = [
  'text',
  'textarea',
  'email',
  'phone',
  'number',
  'select',
  'multi_select',
  'radio',
  'checkbox',
  'date',
  'file',
  'postcode',
] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const CHOICE_FIELD_TYPES: readonly FieldType[] = ['select', 'multi_select', 'radio'];

export const FIELD_MAPPINGS = [
  'customer_name',
  'email',
  'phone',
  'postcode',
  'address_line',
  'service_id',
  'message',
] as const;
export type FieldMapping = (typeof FIELD_MAPPINGS)[number];

export interface FieldOption {
  value: string;
  label: string;
}

export interface FieldValidation {
  required?: boolean;
  /** number: inclusive bounds */
  min?: number;
  max?: number;
  step?: number;
  /** text-like */
  minLength?: number;
  maxLength?: number;
  /** JS regex source, without slashes; anchored automatically */
  pattern?: string;
  patternMessage?: string;
  /** multi_select */
  minSelected?: number;
  maxSelected?: number;
  /** date: ISO date (YYYY-MM-DD) or the keyword "today" */
  minDate?: string;
  maxDate?: string;
  /** file */
  maxFiles?: number;
  maxFileSizeMb?: number;
  accept?: string[];
}

export const CONDITION_OPS = ['eq', 'neq', 'in', 'not_in', 'gt', 'gte', 'lt', 'lte', 'truthy', 'falsy'] as const;
export type ConditionOp = (typeof CONDITION_OPS)[number];

export interface ConditionRule {
  /** key of an earlier field */
  field: string;
  op: ConditionOp;
  value?: string | number | boolean | (string | number)[];
}

export interface FieldConditions {
  mode: 'all' | 'any';
  rules: ConditionRule[];
}

export interface FieldDefinition {
  key: string;
  label: string;
  type: FieldType;
  placeholder?: string;
  helpText?: string;
  options?: FieldOption[];
  validation: FieldValidation;
  /** Field shows (and is validated) only when conditions pass. */
  conditions?: FieldConditions | null;
  mapsTo?: FieldMapping | null;
  width?: 'full' | 'half';
}

export interface FormSchema {
  formKey: string;
  versionNo: number;
  title: string;
  description?: string;
  successMessage?: string;
  fields: FieldDefinition[];
}

/** Uploaded file reference (files go to storage first; answers hold references). */
export interface FileAnswer {
  path: string;
  name: string;
  size: number;
  mime: string;
}

export type AnswerValue = string | number | boolean | string[] | FileAnswer[] | null;
export type Answers = Record<string, AnswerValue | undefined>;

/** Public form payload served to the landing page. */
export interface PublishedForm {
  formId: string;
  versionId: string;
  publishedAt: string;
  schema: FormSchema;
}
