import * as React from 'react';
import {
  validateSubmission,
  visibleFieldKeys,
  type Answers,
  type FieldDefinition,
  type FormSchema,
} from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { FieldError } from '@/components/common/FormRow';
import { cn } from '@/lib/utils';

/**
 * Renders a FormSchema exactly as the landing page should, with conditional logic and
 * client-side validation via the shared validator (identical to the server's rules).
 */
export function FormRenderer({ schema, onSubmit }: { schema: FormSchema; onSubmit?: (values: Answers) => void }) {
  const [answers, setAnswers] = React.useState<Answers>({});
  const [errors, setErrors] = React.useState<Record<string, string[]>>({});
  const visible = visibleFieldKeys(schema, answers);
  const set = (k: string, v: Answers[string]) => setAnswers((a) => ({ ...a, [k]: v }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const r = validateSubmission(schema, answers, { today: new Date().toISOString().slice(0, 10) });
    setErrors(r.errors);
    if (r.valid) onSubmit?.(r.values);
  }

  const control = (f: FieldDefinition) => {
    const id = `pv-${f.key}`;
    const common = {
      id,
      'aria-invalid': !!errors[f.key],
      'aria-describedby': errors[f.key] ? `${id}-error` : undefined,
      placeholder: f.placeholder,
    };
    switch (f.type) {
      case 'textarea':
        return (
          <Textarea {...common} value={(answers[f.key] as string) ?? ''} onChange={(e) => set(f.key, e.target.value)} />
        );
      case 'select':
        return (
          <NativeSelect
            {...common}
            value={(answers[f.key] as string) ?? ''}
            onChange={(e) => set(f.key, e.target.value)}
          >
            <option value="">Choose…</option>
            {f.options?.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </NativeSelect>
        );
      case 'radio':
      case 'multi_select': {
        const multi = f.type === 'multi_select';
        const cur = answers[f.key];
        return (
          <div role={multi ? 'group' : 'radiogroup'} aria-labelledby={`${id}-label`} className="flex flex-wrap gap-2">
            {f.options?.map((o) => {
              const on = multi ? ((cur as string[]) ?? []).includes(o.value) : cur === o.value;
              return (
                <button
                  key={o.value}
                  type="button"
                  role={multi ? 'checkbox' : 'radio'}
                  aria-checked={on}
                  onClick={() =>
                    set(
                      f.key,
                      multi
                        ? on
                          ? (cur as string[]).filter((x) => x !== o.value)
                          : [...((cur as string[]) ?? []), o.value]
                        : o.value,
                    )
                  }
                  className={cn(
                    'rounded-md border px-3 py-1.5 text-sm',
                    on ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-accent',
                  )}
                >
                  {o.label}
                </button>
              );
            })}
          </div>
        );
      }
      case 'checkbox':
        return (
          <label className="flex items-center gap-2 text-sm">
            <Checkbox id={id} checked={answers[f.key] === true} onCheckedChange={(v) => set(f.key, v === true)} />
            {f.label}
          </label>
        );
      case 'file':
        return (
          <p className="rounded-md border border-dashed p-3 text-xs text-muted-foreground">
            File upload (stored in Supabase Storage on the live site)
          </p>
        );
      default:
        return (
          <Input
            {...common}
            type={
              f.type === 'number'
                ? 'number'
                : f.type === 'date'
                  ? 'date'
                  : f.type === 'email'
                    ? 'email'
                    : f.type === 'phone'
                      ? 'tel'
                      : 'text'
            }
            value={(answers[f.key] as string | number) ?? ''}
            onChange={(e) => set(f.key, e.target.value)}
          />
        );
    }
  };

  return (
    <form onSubmit={submit} noValidate className="grid grid-cols-2 gap-4">
      {schema.fields
        .filter((f) => visible.has(f.key))
        .map((f) => (
          <div
            key={f.key}
            className={cn('grid gap-1.5', f.width === 'half' ? 'col-span-2 sm:col-span-1' : 'col-span-2')}
          >
            {f.type !== 'checkbox' && (
              <label id={`pv-${f.key}-label`} htmlFor={`pv-${f.key}`} className="text-sm font-medium">
                {f.label}
                {f.validation.required && <span className="text-destructive"> *</span>}
              </label>
            )}
            {control(f)}
            {f.helpText && <p className="text-xs text-muted-foreground">{f.helpText}</p>}
            <FieldError id={`pv-${f.key}-error`} message={errors[f.key]?.[0]} />
          </div>
        ))}
      <Button type="submit" className="col-span-2">
        Send request
      </Button>
    </form>
  );
}
