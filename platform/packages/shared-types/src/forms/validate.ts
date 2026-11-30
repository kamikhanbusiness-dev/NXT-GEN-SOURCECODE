import {
  CHOICE_FIELD_TYPES,
  CONDITION_OPS,
  FIELD_MAPPINGS,
  FIELD_TYPES,
  type AnswerValue,
  type Answers,
  type ConditionRule,
  type FieldDefinition,
  type FileAnswer,
  type FormSchema,
} from './schema';

/**
 * Pure, dependency-free form logic. Runs in the browser (landing page, admin preview)
 * and on the server (authoritative). Never trust the client result alone.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_RE = /^\+?[0-9 ()-]{7,20}$/;
const UK_POSTCODE_RE = /^([A-Z]{1,2}[0-9][A-Z0-9]?) ?([0-9][A-Z]{2})$/i;
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_PATTERN_LENGTH = 200;
const DEFAULT_TEXT_MAX = 500;
const DEFAULT_TEXTAREA_MAX = 5000;

export type FieldErrors = Record<string, string[]>;

export interface SubmissionResult {
  valid: boolean;
  /** Cleaned + coerced answers for visible fields only. Hidden and unknown keys are dropped. */
  values: Record<string, AnswerValue>;
  errors: FieldErrors;
  /** Keys sent by the client that the schema doesn't know (useful for debugging stale clients). */
  unknownKeys: string[];
}

export interface ValidateOptions {
  /** Today's date (YYYY-MM-DD) in the business timezone; resolves `"today"` in min/maxDate. */
  today?: string;
}

// ---------------------------------------------------------------------------
// Conditions
// ---------------------------------------------------------------------------

const isEmpty = (v: unknown): boolean =>
  v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

function compare(rule: ConditionRule, actual: unknown): boolean {
  const expected = rule.value;
  switch (rule.op) {
    case 'truthy':
      return !isEmpty(actual) && actual !== false;
    case 'falsy':
      return isEmpty(actual) || actual === false;
    case 'eq':
      return Array.isArray(actual) ? actual.includes(expected as string) : String(actual) === String(expected);
    case 'neq':
      return Array.isArray(actual) ? !actual.includes(expected as string) : String(actual) !== String(expected);
    case 'in':
    case 'not_in': {
      const list = (Array.isArray(expected) ? expected : [expected]).map(String);
      const values = (Array.isArray(actual) ? actual : [actual]).map(String);
      const hit = values.some((v) => list.includes(v));
      return rule.op === 'in' ? hit : !hit;
    }
    case 'gt':
    case 'gte':
    case 'lt':
    case 'lte': {
      const a = Number(actual);
      const b = Number(expected);
      if (isEmpty(actual) || Number.isNaN(a) || Number.isNaN(b)) return false;
      return rule.op === 'gt' ? a > b : rule.op === 'gte' ? a >= b : rule.op === 'lt' ? a < b : a <= b;
    }
  }
}

/**
 * Returns the set of visible field keys. Evaluated in field order, and a rule that
 * references a hidden field sees `undefined`, so hiding cascades correctly.
 */
export function visibleFieldKeys(schema: Pick<FormSchema, 'fields'>, answers: Answers): Set<string> {
  const visible = new Set<string>();
  for (const field of schema.fields) {
    const c = field.conditions;
    if (!c || c.rules.length === 0) {
      visible.add(field.key);
      continue;
    }
    const results = c.rules.map((r) => compare(r, visible.has(r.field) ? answers[r.field] : undefined));
    if (c.mode === 'any' ? results.some(Boolean) : results.every(Boolean)) visible.add(field.key);
  }
  return visible;
}

// ---------------------------------------------------------------------------
// Coercion + per-field validation
// ---------------------------------------------------------------------------

function resolveDate(v: string | undefined, today: string): string | undefined {
  return v === 'today' ? today : v;
}

function isFileAnswer(v: unknown): v is FileAnswer {
  return (
    !!v &&
    typeof v === 'object' &&
    typeof (v as FileAnswer).path === 'string' &&
    typeof (v as FileAnswer).size === 'number' &&
    typeof (v as FileAnswer).mime === 'string'
  );
}

function validateField(field: FieldDefinition, raw: unknown, today: string): { value: AnswerValue; errors: string[] } {
  const rules = field.validation ?? {};
  const errors: string[] = [];
  const required = !!rules.required;

  // checkbox: required means "must be ticked"
  if (field.type === 'checkbox') {
    const checked = raw === true || raw === 'true' || raw === 'on' || raw === 1 || raw === '1';
    if (required && !checked) errors.push('This box must be ticked');
    return { value: checked, errors };
  }

  if (isEmpty(typeof raw === 'string' ? raw.trim() : raw)) {
    if (required) errors.push('This field is required');
    return { value: null, errors };
  }

  switch (field.type) {
    case 'text':
    case 'textarea':
    case 'email':
    case 'phone':
    case 'postcode': {
      if (typeof raw !== 'string' && typeof raw !== 'number') return { value: null, errors: ['Must be text'] };
      let s = String(raw).trim();
      const max = rules.maxLength ?? (field.type === 'textarea' ? DEFAULT_TEXTAREA_MAX : DEFAULT_TEXT_MAX);
      if (s.length > max) errors.push(`Must be at most ${max} characters`);
      if (rules.minLength !== undefined && s.length < rules.minLength)
        errors.push(`Must be at least ${rules.minLength} characters`);
      if (field.type === 'email') {
        s = s.toLowerCase();
        if (!EMAIL_RE.test(s)) errors.push('Enter a valid email address');
      }
      if (field.type === 'phone' && !PHONE_RE.test(s)) errors.push('Enter a valid phone number');
      if (field.type === 'postcode') {
        const m = UK_POSTCODE_RE.exec(s.replace(/\s+/g, ' '));
        if (!m) errors.push('Enter a valid UK postcode');
        else s = `${m[1]!.toUpperCase()} ${m[2]!.toUpperCase()}`;
      }
      if (rules.pattern && s.length <= max) {
        try {
          if (!new RegExp(`^(?:${rules.pattern})$`, 'u').test(s)) errors.push(rules.patternMessage ?? 'Invalid format');
        } catch {
          errors.push('Invalid format');
        }
      }
      return { value: s, errors };
    }
    case 'number': {
      const n = typeof raw === 'number' ? raw : Number(String(raw).trim());
      if (!Number.isFinite(n)) return { value: null, errors: ['Must be a number'] };
      if (rules.min !== undefined && n < rules.min) errors.push(`Must be at least ${rules.min}`);
      if (rules.max !== undefined && n > rules.max) errors.push(`Must be at most ${rules.max}`);
      if (rules.step !== undefined && rules.step > 0) {
        const base = rules.min ?? 0;
        const q = (n - base) / rules.step;
        if (Math.abs(q - Math.round(q)) > 1e-9) errors.push(`Must be in steps of ${rules.step}`);
      }
      return { value: n, errors };
    }
    case 'select':
    case 'radio': {
      const s = String(raw);
      if (!field.options?.some((o) => o.value === s)) errors.push('Choose one of the options');
      return { value: s, errors };
    }
    case 'multi_select': {
      const arr = (Array.isArray(raw) ? raw : [raw]).map(String);
      const unique = [...new Set(arr)];
      const allowed = new Set(field.options?.map((o) => o.value));
      if (unique.some((v) => !allowed.has(v))) errors.push('Contains an invalid option');
      if (rules.minSelected !== undefined && unique.length < rules.minSelected)
        errors.push(`Choose at least ${rules.minSelected}`);
      if (rules.maxSelected !== undefined && unique.length > rules.maxSelected)
        errors.push(`Choose at most ${rules.maxSelected}`);
      return { value: unique, errors };
    }
    case 'date': {
      const s = String(raw).slice(0, 10);
      const d = new Date(`${s}T00:00:00Z`);
      if (!ISO_DATE_RE.test(s) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== s) {
        return { value: null, errors: ['Enter a valid date'] };
      }
      const min = resolveDate(rules.minDate, today);
      const max = resolveDate(rules.maxDate, today);
      if (min && s < min) errors.push(`Must be on or after ${min}`);
      if (max && s > max) errors.push(`Must be on or before ${max}`);
      return { value: s, errors };
    }
    case 'file': {
      const files = Array.isArray(raw) ? raw : [raw];
      if (!files.every(isFileAnswer)) return { value: null, errors: ['Invalid file reference'] };
      const maxFiles = rules.maxFiles ?? 1;
      if (files.length > maxFiles) errors.push(`Upload at most ${maxFiles} file(s)`);
      const maxBytes = (rules.maxFileSizeMb ?? 10) * 1024 * 1024;
      if (files.some((f) => f.size > maxBytes)) errors.push(`Each file must be under ${rules.maxFileSizeMb ?? 10} MB`);
      if (rules.accept?.length && files.some((f) => !rules.accept!.includes(f.mime)))
        errors.push('File type not allowed');
      return { value: files, errors };
    }
  }
}

/** Validates answers against a published schema. Authoritative on the server. */
export function validateSubmission(schema: FormSchema, answers: Answers, opts: ValidateOptions = {}): SubmissionResult {
  const today = opts.today ?? new Date().toISOString().slice(0, 10);
  const known = new Set(schema.fields.map((f) => f.key));
  const unknownKeys = Object.keys(answers).filter((k) => !known.has(k));

  const values: Record<string, AnswerValue> = {};
  const errors: FieldErrors = {};
  // Coerce first, then evaluate visibility against coerced values (e.g. "3" > 2).
  const coerced: Answers = {};
  const perField = new Map<string, string[]>();
  for (const field of schema.fields) {
    const r = validateField(field, answers[field.key], today);
    coerced[field.key] = r.value;
    perField.set(field.key, r.errors);
  }
  const visible = visibleFieldKeys(schema, coerced);
  for (const field of schema.fields) {
    if (!visible.has(field.key)) continue;
    values[field.key] = coerced[field.key] ?? null;
    const errs = perField.get(field.key)!;
    if (errs.length) errors[field.key] = errs;
  }
  return { valid: Object.keys(errors).length === 0, values, errors, unknownKeys };
}

// ---------------------------------------------------------------------------
// Definition (designer) validation: run before publishing a version.
// ---------------------------------------------------------------------------

export interface DefinitionIssue {
  fieldKey?: string;
  message: string;
}

export function validateFormDefinition(fields: FieldDefinition[]): DefinitionIssue[] {
  const issues: DefinitionIssue[] = [];
  const seen = new Map<string, FieldDefinition>();
  const mappings = new Set<string>();

  if (fields.length === 0) issues.push({ message: 'A form needs at least one published field' });

  for (const f of fields) {
    if (!/^[a-z][a-z0-9_]{0,62}$/.test(f.key))
      issues.push({ fieldKey: f.key, message: 'Key must be snake_case and start with a letter' });
    if (seen.has(f.key)) issues.push({ fieldKey: f.key, message: 'Duplicate field key' });
    if (!FIELD_TYPES.includes(f.type)) issues.push({ fieldKey: f.key, message: `Unknown type "${f.type}"` });

    if (CHOICE_FIELD_TYPES.includes(f.type)) {
      const opts = f.options ?? [];
      if (opts.length === 0) issues.push({ fieldKey: f.key, message: 'Choice fields need at least one option' });
      const values = opts.map((o) => o.value);
      if (new Set(values).size !== values.length)
        issues.push({ fieldKey: f.key, message: 'Option values must be unique' });
      if (opts.some((o) => !o.value.trim() || !o.label.trim()))
        issues.push({ fieldKey: f.key, message: 'Options need a value and a label' });
    }

    const v = f.validation ?? {};
    if (v.min !== undefined && v.max !== undefined && v.min > v.max)
      issues.push({ fieldKey: f.key, message: 'min is greater than max' });
    if (v.minLength !== undefined && v.maxLength !== undefined && v.minLength > v.maxLength)
      issues.push({ fieldKey: f.key, message: 'minLength is greater than maxLength' });
    if (v.minSelected !== undefined && v.maxSelected !== undefined && v.minSelected > v.maxSelected)
      issues.push({ fieldKey: f.key, message: 'minSelected is greater than maxSelected' });
    if (v.pattern !== undefined) {
      if (v.pattern.length > MAX_PATTERN_LENGTH)
        issues.push({ fieldKey: f.key, message: `Pattern longer than ${MAX_PATTERN_LENGTH} characters` });
      try {
        new RegExp(v.pattern, 'u');
      } catch {
        issues.push({ fieldKey: f.key, message: 'Pattern is not a valid regular expression' });
      }
    }

    if (f.mapsTo) {
      if (!FIELD_MAPPINGS.includes(f.mapsTo))
        issues.push({ fieldKey: f.key, message: `Unknown mapping "${f.mapsTo}"` });
      if (mappings.has(f.mapsTo))
        issues.push({ fieldKey: f.key, message: `Mapping "${f.mapsTo}" is used by another field` });
      mappings.add(f.mapsTo);
    }

    for (const rule of f.conditions?.rules ?? []) {
      if (!CONDITION_OPS.includes(rule.op))
        issues.push({ fieldKey: f.key, message: `Unknown condition operator "${rule.op}"` });
      if (rule.field === f.key) issues.push({ fieldKey: f.key, message: 'A field cannot depend on itself' });
      else if (!seen.has(rule.field))
        issues.push({
          fieldKey: f.key,
          message: `Condition references "${rule.field}", which must be an earlier published field`,
        });
    }

    seen.set(f.key, f);
  }

  // A contact route is mandatory so the business can respond.
  if (fields.length > 0 && !mappings.has('email') && !mappings.has('phone')) {
    issues.push({ message: 'Map at least one field to "email" or "phone"' });
  }
  if (fields.length > 0 && !mappings.has('customer_name')) {
    issues.push({ message: 'Map one field to "customer_name"' });
  }
  return issues;
}
