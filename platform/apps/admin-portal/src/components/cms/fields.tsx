/**
 * Controlled form fields for the CMS editors (pages, posts, settings, menus, estimator).
 * Errors are looked up by schema path ("blocks.2.title"), produced from the shared Zod schemas
 * with `issuesToErrors`, so the admin shows exactly what the API would reject.
 */
import * as React from 'react';
import type { z } from 'zod';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { NativeSelect } from '@/components/ui/native-select';
import { Switch } from '@/components/ui/switch';
import { cn } from '@/lib/utils';

export type Errors = Record<string, string>;

/** Zod issues → { "path.to.field": "message" } (first message per path). */
export function issuesToErrors(issues: z.core.$ZodIssue[], prefix: (string | number)[] = []): Errors {
  const out: Errors = {};
  for (const i of issues) {
    const key = [...prefix, ...i.path].join('.');
    out[key] ??= i.message;
  }
  return out;
}

/** True when any error sits at or under `path`. */
export const hasErrorUnder = (errors: Errors, path: string) =>
  Object.keys(errors).some((k) => k === path || k.startsWith(`${path}.`));

let uid = 0;
const useFieldId = (name?: string) => React.useMemo(() => `f-${name?.replace(/\W+/g, '-') ?? ''}-${++uid}`, [name]);

export function FieldShell({
  id,
  label,
  hint,
  error,
  counter,
  children,
  className,
  inline,
}: {
  id: string;
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string;
  counter?: { value: number; max: number; ideal?: [number, number] };
  children: React.ReactNode;
  className?: string;
  inline?: boolean;
}) {
  const tone =
    counter &&
    (counter.value > counter.max
      ? 'text-destructive'
      : counter.ideal && (counter.value < counter.ideal[0] || counter.value > counter.ideal[1]) && counter.value > 0
        ? 'text-warning'
        : 'text-muted-foreground');
  if (inline)
    return (
      <div className={cn('flex items-start justify-between gap-4 rounded-lg border bg-card px-3.5 py-3', className)}>
        <div className="min-w-0">
          <label htmlFor={id} className="block text-[13px] font-medium">
            {label}
          </label>
          {hint && <p className="mt-0.5 text-xs text-muted-foreground">{hint}</p>}
          {error && (
            <p role="alert" className="mt-1 text-xs text-destructive">
              {error}
            </p>
          )}
        </div>
        <div className="shrink-0 pt-0.5">{children}</div>
      </div>
    );
  return (
    <div className={cn('grid min-w-0 content-start gap-1.5', className)}>
      <div className="flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-[13px] font-medium">
          {label}
        </label>
        {counter && (
          <span className={cn('text-[11px] tabular-nums', tone)} aria-live="polite">
            {counter.value}/{counter.max}
          </span>
        )}
      </div>
      {children}
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      ) : (
        hint && <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

interface Base {
  label: React.ReactNode;
  hint?: React.ReactNode;
  error?: string;
  className?: string;
  name?: string;
  disabled?: boolean;
}

export function TextField({
  value,
  onChange,
  max,
  ideal,
  placeholder,
  type = 'text',
  mono,
  ...b
}: Base & {
  value: string | undefined;
  onChange: (v: string) => void;
  max?: number;
  ideal?: [number, number];
  placeholder?: string;
  type?: string;
  mono?: boolean;
}) {
  const id = useFieldId(b.name);
  const v = value ?? '';
  return (
    <FieldShell
      id={id}
      label={b.label}
      hint={b.hint}
      error={b.error}
      className={b.className}
      counter={max ? { value: v.length, max, ideal } : undefined}
    >
      <Input
        id={id}
        type={type}
        value={v}
        placeholder={placeholder}
        disabled={b.disabled}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!b.error}
        aria-describedby={b.error ? `${id}-error` : undefined}
        className={cn(mono && 'font-mono text-[12.5px]')}
      />
    </FieldShell>
  );
}

export function TextAreaField({
  value,
  onChange,
  max,
  ideal,
  rows = 3,
  placeholder,
  ...b
}: Base & {
  value: string | undefined;
  onChange: (v: string) => void;
  max?: number;
  ideal?: [number, number];
  rows?: number;
  placeholder?: string;
}) {
  const id = useFieldId(b.name);
  const v = value ?? '';
  return (
    <FieldShell
      id={id}
      label={b.label}
      hint={b.hint}
      error={b.error}
      className={b.className}
      counter={max ? { value: v.length, max, ideal } : undefined}
    >
      <Textarea
        id={id}
        rows={rows}
        value={v}
        placeholder={placeholder}
        disabled={b.disabled}
        onChange={(e) => onChange(e.target.value)}
        aria-invalid={!!b.error}
        className="min-h-0 resize-y"
      />
    </FieldShell>
  );
}

export function NumberField({
  value,
  onChange,
  min,
  max,
  step,
  prefix,
  suffix,
  placeholder,
  ...b
}: Base & {
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  placeholder?: string;
}) {
  const id = useFieldId(b.name);
  return (
    <FieldShell id={id} label={b.label} hint={b.hint} error={b.error} className={b.className}>
      <NumberInput
        id={id}
        value={value}
        onChange={onChange}
        min={min}
        max={max}
        step={step}
        prefix={prefix}
        suffix={suffix}
        invalid={!!b.error}
        placeholder={placeholder}
        disabled={b.disabled}
      />
    </FieldShell>
  );
}

/** Number input that keeps what the user is typing ("1." / "") instead of fighting them. */
export function NumberInput({
  id,
  value,
  onChange,
  min,
  max,
  step,
  prefix,
  suffix,
  invalid,
  placeholder,
  disabled,
  className,
  'aria-label': ariaLabel,
}: {
  id?: string;
  value: number | undefined;
  onChange: (v: number | undefined) => void;
  min?: number;
  max?: number;
  step?: number;
  prefix?: string;
  suffix?: string;
  invalid?: boolean;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
  'aria-label'?: string;
}) {
  const [text, setText] = React.useState(value === undefined ? '' : String(value));
  React.useEffect(() => {
    if (Number(text) !== value || (value === undefined && text !== ''))
      setText(value === undefined ? '' : String(value));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={cn('relative', className)}>
      {prefix && (
        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[13px] text-muted-foreground">
          {prefix}
        </span>
      )}
      <Input
        id={id}
        inputMode="decimal"
        value={text}
        min={min}
        max={max}
        step={step}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={ariaLabel}
        aria-invalid={invalid}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.-]/g, '');
          setText(t);
          if (t === '' || t === '-') onChange(undefined);
          else if (!Number.isNaN(Number(t)) && !t.endsWith('.')) onChange(Number(t));
        }}
        className={cn('tabular-nums', prefix && 'pl-7', suffix && 'pr-10')}
      />
      {suffix && (
        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">
          {suffix}
        </span>
      )}
    </div>
  );
}

export function SwitchField({
  value,
  onChange,
  ...b
}: Base & { value: boolean | undefined; onChange: (v: boolean) => void }) {
  const id = useFieldId(b.name);
  return (
    <FieldShell id={id} label={b.label} hint={b.hint} error={b.error} className={b.className} inline>
      <Switch id={id} checked={!!value} onCheckedChange={onChange} disabled={b.disabled} />
    </FieldShell>
  );
}

export function SelectField<T extends string>({
  value,
  onChange,
  options,
  placeholder,
  ...b
}: Base & {
  value: T | undefined;
  onChange: (v: T | undefined) => void;
  options: readonly { value: T; label: string }[];
  placeholder?: string;
}) {
  const id = useFieldId(b.name);
  return (
    <FieldShell id={id} label={b.label} hint={b.hint} error={b.error} className={b.className}>
      <NativeSelect
        id={id}
        value={value ?? ''}
        disabled={b.disabled}
        aria-invalid={!!b.error}
        onChange={(e) => onChange((e.target.value || undefined) as T | undefined)}
      >
        {placeholder !== undefined && <option value="">{placeholder}</option>}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </NativeSelect>
    </FieldShell>
  );
}

/** Section card used by every CMS editor. */
export function Section({
  title,
  description,
  children,
  actions,
  className,
  id,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  children: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
  id?: string;
}) {
  return (
    <section id={id} className={cn('scroll-mt-16 rounded-xl border bg-card shadow-card', className)}>
      <header className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3.5 sm:px-5">
        <div className="min-w-0">
          <h2 className="text-[13.5px] font-semibold tracking-[-0.01em]">{title}</h2>
          {description && <p className="mt-0.5 text-[12.5px] text-muted-foreground">{description}</p>}
        </div>
        {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
      </header>
      <div className="grid gap-4 p-4 sm:p-5">{children}</div>
    </section>
  );
}

export const Grid2 = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <div className={cn('grid gap-4 sm:grid-cols-2', className)}>{children}</div>
);

/** Sets `obj[path] = value` immutably (path like ["blocks", 2, "title"]). */
export function setIn<T>(obj: T, path: (string | number)[], value: unknown): T {
  if (!path.length) return value as T;
  const [head, ...rest] = path;
  const base = (Array.isArray(obj) ? [...obj] : { ...(obj as object) }) as Record<string | number, unknown>;
  base[head!] = setIn(base[head!], rest, value);
  if (value === undefined && !rest.length && !Array.isArray(obj)) delete base[head!];
  return base as T;
}
