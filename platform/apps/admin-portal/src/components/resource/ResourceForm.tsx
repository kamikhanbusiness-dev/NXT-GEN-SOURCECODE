/**
 * Schema-driven create/edit dialog for the config-driven modules. Each field spec yields both
 * the input and its Zod rule, so client validation mirrors the server DTOs; server field errors
 * (VALIDATION_FAILED / DUPLICATE) are mapped back onto the inputs.
 */
import * as React from 'react';
import type { FieldValues, Resolver } from 'react-hook-form';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useQuery } from '@tanstack/react-query';
import { Star } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { FormRow } from '@/components/common/FormRow';
import { toastError } from '@/lib/toast-error';
import { applyServerErrors } from '@/lib/api';
import { cn, slugify } from '@/lib/utils';

export type FieldSpec = {
  name: string;
  label: string;
  hint?: string;
  required?: boolean;
  /** Full row width in the 2-column grid */
  wide?: boolean;
  /** Only shown when creating / editing */
  only?: 'create' | 'edit';
  /** Empty value is sent as null (column is nullable). Otherwise empty text → '' and empty number → omitted. */
  nullable?: boolean;
  /** Show (and validate/send) the field only when this returns true for the current values. */
  showIf?: (values: Record<string, unknown>) => boolean;
} & (
  | {
      type: 'text';
      max?: number;
      /** Minimum length when filled in */
      min?: number;
      /** UK phone number (07…, 01…, +44…) */
      phone?: boolean;
      /** UK postcode, e.g. NG1 1AA */
      postcode?: boolean;
      pattern?: RegExp;
      patternMessage?: string;
      email?: boolean;
      url?: boolean;
      slugFrom?: string;
      upper?: boolean;
    }
  | { type: 'textarea'; max?: number; min?: number; rows?: number }
  | { type: 'number'; min?: number; max?: number; int?: boolean; money?: boolean }
  | { type: 'switch' }
  | {
      type: 'select';
      options: { value: string; label: string }[] | (() => Promise<{ value: string; label: string }[]>);
    }
  | { type: 'datetime' }
  | {
      type: 'lines';
      max?: number;
      upper?: boolean;
      hint?: string;
      linePattern?: RegExp;
      lineMessage?: string;
      maxLines?: number;
    }
  | { type: 'json' }
  | { type: 'rating' }
);

/** UK formats (same rules as the website forms). */
const UK_PHONE_RE = /^(?:\+44\s?|0)(?:\d\s?){9,10}$/;
const UK_POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i;

function zodFor(f: FieldSpec): z.ZodTypeAny {
  const opt = <T extends z.ZodTypeAny>(s: T) => (f.required ? s : s.optional().or(z.literal('')));
  switch (f.type) {
    case 'text': {
      let s = z.string().trim();
      if (f.required) s = s.min(1, 'Required');
      if (f.min) s = s.min(f.min, `At least ${f.min} characters`);
      if (f.max) s = s.max(f.max, `At most ${f.max} characters`);
      if (f.email) return opt(z.string().trim().email('Enter a valid email, e.g. name@example.com'));
      if (f.phone)
        return opt(z.string().trim().regex(UK_PHONE_RE, 'Enter a UK phone number, e.g. 0115 000 0000 or 07700 900000'));
      if (f.postcode) return opt(z.string().trim().regex(UK_POSTCODE_RE, 'Enter a UK postcode, e.g. NG1 1AA'));
      if (f.url) return opt(z.url('Enter a full URL (https://…)'));
      if (f.pattern)
        return f.required
          ? s.regex(f.pattern, f.patternMessage ?? 'Invalid format')
          : s.regex(f.pattern, f.patternMessage ?? 'Invalid format').or(z.literal(''));
      return s;
    }
    case 'textarea': {
      let s = z.string();
      if (f.required) s = s.trim().min(1, 'Required');
      if (f.min) {
        const min = f.min;
        s = s.refine(
          (v) => !v.trim() || v.trim().length >= min,
          `At least ${min} characters`,
        ) as unknown as z.ZodString;
      }
      return f.max ? s.max(f.max, `At most ${f.max} characters`) : s;
    }
    case 'number': {
      let n = z.coerce.number({ error: 'Enter a number' });
      if (f.int) n = n.int('Whole numbers only');
      if (f.min !== undefined) n = n.min(f.min, `At least ${f.min}`);
      if (f.max !== undefined) n = n.max(f.max, `At most ${f.max}`);
      return f.required ? n : z.union([z.literal(''), n]);
    }
    case 'switch':
      return z.boolean();
    case 'select':
      return f.required ? z.string().min(1, 'Choose an option') : z.string();
    case 'datetime':
      return f.required ? z.string().min(1, 'Required') : z.string();
    case 'lines': {
      const { linePattern, lineMessage, maxLines, upper } = f;
      return z.string().superRefine((v, ctx) => {
        const lines = v
          .split('\n')
          .map((l) => l.trim())
          .filter(Boolean)
          .map((l) => (upper ? l.toUpperCase() : l));
        if (maxLines && lines.length > maxLines) ctx.addIssue({ code: 'custom', message: `At most ${maxLines} lines` });
        const bad = linePattern ? lines.find((l) => !linePattern.test(l)) : undefined;
        if (bad !== undefined)
          ctx.addIssue({ code: 'custom', message: `“${bad}”: ${lineMessage ?? 'invalid format'}` });
      });
    }
    case 'rating':
      return f.required
        ? z.coerce.number().int().min(1, 'Pick a rating').max(5)
        : z.coerce.number().int().min(0).max(5);
    case 'json':
      return z.string().refine((s) => {
        try {
          const v = JSON.parse(s || '{}');
          return typeof v === 'object' && v !== null && !Array.isArray(v);
        } catch {
          return false;
        }
      }, 'Must be a valid JSON object');
  }
}

/** API value → form value */
function toForm(f: FieldSpec, v: unknown): unknown {
  switch (f.type) {
    case 'switch':
      return !!v;
    case 'lines':
      return Array.isArray(v) ? v.join('\n') : '';
    case 'json':
      return JSON.stringify(v ?? {}, null, 2);
    case 'datetime':
      return v ? new Date(v as string).toISOString().slice(0, 16) : '';
    case 'number':
      return v === null || v === undefined ? '' : f.money ? (Number(v) / 100).toFixed(2) : v;
    case 'rating':
      return v ?? 0;
    default:
      return v ?? '';
  }
}

/** Form value → API value (empty optional → null so PATCH can clear it) */
function toApi(f: FieldSpec, v: unknown): unknown {
  switch (f.type) {
    case 'lines':
      return String(v ?? '')
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((s) => (f.upper ? s.toUpperCase() : s));
    case 'json':
      return JSON.parse(String(v || '{}'));
    case 'datetime':
      return v ? new Date(String(v)).toISOString() : null;
    case 'number':
      return v === '' || v === undefined
        ? f.nullable
          ? null
          : undefined
        : f.money
          ? Math.round(Number(v) * 100)
          : Number(v);
    case 'select':
      return v === '' ? (f.nullable ? null : undefined) : v;
    case 'rating':
      return Number(v) || (f.nullable ? null : undefined);
    case 'text': {
      if (v === '' || v === undefined) return f.nullable ? null : '';
      const t = String(v).trim();
      if (f.postcode) return t.toUpperCase().replace(/^(.+?)\s*(\d[A-Z]{2})$/, '$1 $2');
      return f.upper ? t.toUpperCase() : t;
    }
    default:
      return v;
  }
}

/** Select with static or loaded options. Options are passed as direct <option> children (NativeSelect reads them). */
function ResourceSelect({
  spec,
  id,
  invalid,
  value,
  onChange,
  onBlur,
  selectRef,
}: {
  spec: Extract<FieldSpec, { type: 'select' }>;
  id: string;
  invalid: boolean;
  value: string;
  onChange: (v: string) => void;
  onBlur: () => void;
  selectRef: React.Ref<HTMLButtonElement>;
}) {
  const q = useQuery({
    queryKey: ['options', spec.name],
    enabled: typeof spec.options === 'function',
    staleTime: 60_000,
    queryFn: () => (spec.options as () => Promise<{ value: string; label: string }[]>)(),
  });
  const options = typeof spec.options === 'function' ? (q.data ?? []) : spec.options;
  return (
    <NativeSelect
      id={id}
      aria-invalid={invalid}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onBlur={onBlur}
      ref={selectRef}
    >
      <option value="">{q.isLoading ? 'Loading…' : spec.required ? 'Choose…' : 'None'}</option>
      {options.map((o) => (
        <option key={o.value} value={o.value}>
          {o.label}
        </option>
      ))}
    </NativeSelect>
  );
}

export interface ResourceFormProps {
  title: string;
  fields: FieldSpec[];
  /** Existing row (edit) or undefined (create) */
  row?: Record<string, unknown> & { version?: number };
  defaults?: Record<string, unknown>;
  open: boolean;
  onClose(): void;
  onSubmit(body: Record<string, unknown>): Promise<unknown>;
  readOnly?: boolean;
  /** Rules that involve several fields; return { field: message } for each problem. */
  validate?: (values: Record<string, unknown>, mode: 'create' | 'edit') => Record<string, string>;
}

export function ResourceForm({
  title,
  fields,
  row,
  defaults,
  open,
  onClose,
  onSubmit,
  readOnly,
  validate,
}: ResourceFormProps) {
  const mode = row ? 'edit' : 'create';
  const active = React.useMemo(() => fields.filter((f) => !f.only || f.only === mode), [fields, mode]);
  // Only visible fields (showIf) are validated; cross-field rules (validate) run on top.
  const resolver = React.useMemo<Resolver<FieldValues>>(
    () => async (values, ctx, options) => {
      const visible = active.filter((f) => !f.showIf || f.showIf(values));
      const schema = z.object(Object.fromEntries(visible.map((f) => [f.name, zodFor(f)]))).superRefine((v, c) => {
        for (const [path, message] of Object.entries(validate?.(values, mode) ?? {}))
          c.addIssue({ code: 'custom', path: [path], message });
      });
      return (zodResolver(schema) as Resolver<FieldValues>)(values, ctx, options);
    },
    [active, validate, mode],
  );
  const initial = React.useMemo(
    () =>
      Object.fromEntries(
        active.map((f) => [
          f.name,
          toForm(f, row ? row[f.name] : (defaults?.[f.name] ?? (f.type === 'switch' ? false : undefined))),
        ]),
      ),
    [active, row, defaults],
  );
  // The schema is built at runtime from `fields`, so the form is typed by its values, not statically.
  const form = useForm<FieldValues>({ resolver, defaultValues: initial, mode: 'onTouched' });
  const values = form.watch();
  const visible = active.filter((f) => !f.showIf || f.showIf(values));
  const { reset } = form;
  React.useEffect(() => {
    if (open) reset(initial);
  }, [open, initial, reset]);
  const errors = form.formState.errors as Record<string, { message?: string } | undefined>;
  const slugTouched = React.useRef(mode === 'edit');

  const submit = form.handleSubmit(async (values) => {
    const body: Record<string, unknown> = {};
    for (const f of active.filter((x) => !x.showIf || x.showIf(values))) {
      const v = toApi(f, values[f.name]);
      if (v !== undefined) body[f.name] = v;
    }
    if (row) body.version = row.version;
    try {
      await onSubmit(body);
      onClose();
    } catch (e) {
      if (!applyServerErrors(e, form.setError)) toastError(e);
    }
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={title} className="max-w-2xl">
        <form onSubmit={submit} noValidate>
          <fieldset disabled={readOnly || form.formState.isSubmitting} className="grid gap-4 sm:grid-cols-2">
            {visible.map((f) => {
              const id = `rf-${f.name}`;
              const invalid = !!errors[f.name];
              const label = `${f.label}${f.required ? ' *' : ''}`;
              const wide = f.wide || ['textarea', 'json', 'lines'].includes(f.type);
              const reg = form.register(f.name);
              let control: React.ReactNode;
              switch (f.type) {
                case 'textarea':
                  control = <Textarea id={id} rows={f.rows ?? 4} aria-invalid={invalid} {...reg} />;
                  break;
                case 'json':
                  control = (
                    <Textarea
                      id={id}
                      rows={10}
                      className="font-mono text-xs"
                      spellCheck={false}
                      aria-invalid={invalid}
                      {...reg}
                    />
                  );
                  break;
                case 'lines':
                  control = <Textarea id={id} rows={3} aria-invalid={invalid} {...reg} />;
                  break;
                case 'number':
                  control = (
                    <Input
                      id={id}
                      type="number"
                      step={f.money ? '0.01' : f.int ? '1' : 'any'}
                      inputMode="decimal"
                      aria-invalid={invalid}
                      {...reg}
                    />
                  );
                  break;
                case 'datetime':
                  control = <Input id={id} type="datetime-local" aria-invalid={invalid} {...reg} />;
                  break;
                case 'select':
                  control = (
                    <Controller
                      control={form.control}
                      name={f.name}
                      render={({ field }) => (
                        <ResourceSelect
                          spec={f}
                          id={id}
                          invalid={invalid}
                          value={(field.value as string) ?? ''}
                          onChange={field.onChange}
                          onBlur={field.onBlur}
                          selectRef={field.ref}
                        />
                      )}
                    />
                  );
                  break;
                case 'switch':
                  control = (
                    <Controller
                      control={form.control}
                      name={f.name}
                      render={({ field }) => (
                        <Switch id={id} checked={!!field.value} onCheckedChange={field.onChange} />
                      )}
                    />
                  );
                  break;
                case 'rating':
                  control = (
                    <Controller
                      control={form.control}
                      name={f.name}
                      render={({ field }) => (
                        <div role="radiogroup" aria-labelledby={`${id}-label`} className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((n) => (
                            <button
                              key={n}
                              type="button"
                              role="radio"
                              aria-checked={Number(field.value) === n}
                              aria-label={`${n} star${n > 1 ? 's' : ''}`}
                              onClick={() => field.onChange(n)}
                              className="rounded p-0.5"
                            >
                              <Star
                                className={cn(
                                  'size-6',
                                  n <= Number(field.value) ? 'fill-warning text-warning' : 'text-muted-foreground',
                                )}
                              />
                            </button>
                          ))}
                        </div>
                      )}
                    />
                  );
                  break;
                default:
                  control = (
                    <Input
                      id={id}
                      type={f.email ? 'email' : f.url ? 'url' : f.phone ? 'tel' : 'text'}
                      autoComplete={f.email ? 'email' : f.phone ? 'tel' : f.postcode ? 'postal-code' : undefined}
                      className={cn(f.postcode && 'uppercase')}
                      aria-invalid={invalid}
                      {...form.register(f.name, {
                        onChange: (e) => {
                          if (f.slugFrom === undefined) {
                            // Auto-fill any slug field that is derived from this one, until the user edits it.
                            const slugField = active.find((x) => x.type === 'text' && x.slugFrom === f.name);
                            if (slugField && !slugTouched.current)
                              form.setValue(slugField.name, slugify(e.target.value), { shouldValidate: true });
                          } else slugTouched.current = true;
                        },
                      })}
                    />
                  );
              }
              if (f.type === 'switch') {
                return (
                  <div
                    key={f.name}
                    className={cn(
                      'flex items-center justify-between gap-3 rounded-md border px-3 py-2',
                      wide && 'sm:col-span-2',
                    )}
                  >
                    <label htmlFor={id} className="text-sm font-medium">
                      {f.label}
                      {f.hint && <span className="block text-xs font-normal text-muted-foreground">{f.hint}</span>}
                    </label>
                    {control}
                  </div>
                );
              }
              return (
                <FormRow
                  key={f.name}
                  label={label}
                  htmlFor={id}
                  error={errors[f.name]?.message}
                  hint={f.hint}
                  className={cn(wide && 'sm:col-span-2')}
                >
                  {control}
                </FormRow>
              );
            })}
          </fieldset>
          {!readOnly && (
            <DialogFooter className="mt-6">
              <Button type="button" variant="outline" onClick={onClose}>
                Cancel
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting && <Spinner />}
                {mode === 'edit' ? 'Save changes' : 'Create'}
              </Button>
            </DialogFooter>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
