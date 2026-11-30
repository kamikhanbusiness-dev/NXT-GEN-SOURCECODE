import * as React from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { GitBranch } from 'lucide-react';
import { CONDITION_OPS, FIELD_MAPPINGS, FIELD_TYPES } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { FormRow } from '@/components/common/FormRow';
import { toastError } from '@/lib/toast-error';
import { ApiError, call, client } from '@/lib/api';
import { titleCase } from '@/lib/utils';
import { type Field, type Detail } from './types';

// ---------------------------------------------------------------- field editor
interface FieldDraft {
  key: string;
  label: string;
  type: string;
  placeholder: string;
  helpText: string;
  width: 'full' | 'half';
  mapsTo: string;
  isPublished: boolean;
  optionsText: string;
  required: boolean;
  min: string;
  max: string;
  maxLength: string;
  pattern: string;
  condField: string;
  condOp: string;
  condValue: string;
}

const draftOf = (f?: Field): FieldDraft => ({
  key: f?.key ?? '',
  label: f?.label ?? '',
  type: f?.type ?? 'text',
  placeholder: f?.placeholder ?? '',
  helpText: f?.helpText ?? '',
  width: f?.width ?? 'full',
  mapsTo: f?.mapsTo ?? '',
  isPublished: f?.isPublished ?? true,
  optionsText: (f?.options ?? []).map((o) => `${o.value}|${o.label}`).join('\n'),
  required: !!f?.validation?.required,
  min: f?.validation?.min?.toString() ?? '',
  max: f?.validation?.max?.toString() ?? '',
  maxLength: f?.validation?.maxLength?.toString() ?? '',
  pattern: f?.validation?.pattern ?? '',
  condField: f?.conditions?.rules?.[0]?.field ?? '',
  condOp: f?.conditions?.rules?.[0]?.op ?? 'eq',
  condValue: String(f?.conditions?.rules?.[0]?.value ?? ''),
});

const num = (s: string) => (s === '' ? undefined : Number(s));

export function FieldDialog({
  form,
  field,
  open,
  onClose,
}: {
  form: Detail;
  field?: Field;
  open: boolean;
  onClose(): void;
}) {
  const qc = useQueryClient();
  const [d, setD] = React.useState<FieldDraft>(draftOf(field));
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    if (open) {
      setD(draftOf(field));
      setErrors({});
    }
  }, [open, field]);
  const up = <K extends keyof FieldDraft>(k: K, v: FieldDraft[K]) => setD((x) => ({ ...x, [k]: v }));
  const choice = ['select', 'multi_select', 'radio'].includes(d.type);
  const earlier = form.fields.filter(
    (f) => f.sortOrder < (field?.sortOrder ?? Number.MAX_SAFE_INTEGER) && f.key !== field?.key,
  );

  const save = useMutation({
    mutationFn: () => {
      const body = {
        key: d.key,
        label: d.label,
        type: d.type as Field['type'],
        placeholder: d.placeholder,
        helpText: d.helpText,
        width: d.width,
        mapsTo: (d.mapsTo || null) as Field['mapsTo'],
        isPublished: d.isPublished,
        options: choice
          ? d.optionsText
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
              .map((l) => {
                const [v, ...rest] = l.split('|');
                return { value: v!.trim(), label: (rest.join('|') || v!).trim() };
              })
          : [],
        validation: Object.fromEntries(
          Object.entries({
            required: d.required,
            min: num(d.min),
            max: num(d.max),
            maxLength: num(d.maxLength),
            pattern: d.pattern || undefined,
          }).filter(([, v]) => v !== undefined),
        ),
        conditions: d.condField
          ? { mode: 'all' as const, rules: [{ field: d.condField, op: d.condOp as never, value: d.condValue }] }
          : null,
      };
      return field
        ? call(() =>
            client.PATCH('/admin/v1/forms/fields/{fieldId}', {
              params: { path: { fieldId: field.id } },
              body: { ...body, version: field.version },
            }),
          )
        : call(() => client.POST('/admin/v1/forms/{id}/fields', { params: { path: { id: form.id } }, body }));
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['forms'] });
      toast.success('Field saved to the draft');
      onClose();
    },
    onError: (e) => {
      if (e instanceof ApiError && Object.keys(e.fields).length)
        setErrors(Object.fromEntries(Object.entries(e.fields).map(([k, v]) => [k, v[0]!])));
      else toastError(e);
    },
  });

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={field ? `Edit “${field.label}”` : 'Add field'}
        description="Changes go to the draft. Publish to make them live."
        className="max-w-2xl"
      >
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          noValidate
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <FormRow label="Label" htmlFor="f-label" error={errors.label}>
              <Input id="f-label" required value={d.label} onChange={(e) => up('label', e.target.value)} />
            </FormRow>
            <FormRow
              label="Key"
              htmlFor="f-key"
              error={errors.key}
              hint={
                field?.keyLocked ? 'Locked: used by a published version' : 'snake_case; answers are stored under it'
              }
            >
              <Input
                id="f-key"
                value={d.key}
                disabled={field?.keyLocked}
                onChange={(e) => up('key', e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '_'))}
              />
            </FormRow>
            <FormRow label="Type" htmlFor="f-type">
              <NativeSelect id="f-type" value={d.type} onChange={(e) => up('type', e.target.value)}>
                {FIELD_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {titleCase(t)}
                  </option>
                ))}
              </NativeSelect>
            </FormRow>
            <FormRow label="Width" htmlFor="f-width">
              <NativeSelect
                id="f-width"
                value={d.width}
                onChange={(e) => up('width', e.target.value as 'full' | 'half')}
              >
                <option value="full">Full</option>
                <option value="half">Half</option>
              </NativeSelect>
            </FormRow>
            <FormRow label="Placeholder" htmlFor="f-ph">
              <Input id="f-ph" value={d.placeholder} onChange={(e) => up('placeholder', e.target.value)} />
            </FormRow>
            <FormRow label="Saves to" htmlFor="f-map" hint="Maps the answer onto the quotation record">
              <NativeSelect id="f-map" value={d.mapsTo} onChange={(e) => up('mapsTo', e.target.value)}>
                <option value="">Answers only</option>
                {FIELD_MAPPINGS.map((m) => (
                  <option key={m} value={m}>
                    {titleCase(m)}
                  </option>
                ))}
              </NativeSelect>
            </FormRow>
          </div>
          <FormRow label="Help text" htmlFor="f-help">
            <Input id="f-help" value={d.helpText} onChange={(e) => up('helpText', e.target.value)} />
          </FormRow>
          {choice && (
            <FormRow label="Options" htmlFor="f-opts" error={errors.options} hint="One per line: value|Label">
              <Textarea
                id="f-opts"
                rows={4}
                className="font-mono text-xs"
                value={d.optionsText}
                onChange={(e) => up('optionsText', e.target.value)}
              />
            </FormRow>
          )}
          <fieldset className="grid gap-3 rounded-lg border p-3">
            <legend className="px-1 text-sm font-medium">Validation</legend>
            <label className="flex items-center gap-2 text-sm">
              <Checkbox checked={d.required} onCheckedChange={(v) => up('required', v === true)} />
              Required
            </label>
            <div className="grid gap-3 sm:grid-cols-4">
              {d.type === 'number' && (
                <>
                  <FormRow label="Min" htmlFor="f-min">
                    <Input id="f-min" type="number" value={d.min} onChange={(e) => up('min', e.target.value)} />
                  </FormRow>
                  <FormRow label="Max" htmlFor="f-max">
                    <Input id="f-max" type="number" value={d.max} onChange={(e) => up('max', e.target.value)} />
                  </FormRow>
                </>
              )}
              {['text', 'textarea'].includes(d.type) && (
                <>
                  <FormRow label="Max length" htmlFor="f-ml">
                    <Input
                      id="f-ml"
                      type="number"
                      value={d.maxLength}
                      onChange={(e) => up('maxLength', e.target.value)}
                    />
                  </FormRow>
                  <FormRow label="Pattern (regex)" htmlFor="f-pat" className="sm:col-span-3">
                    <Input
                      id="f-pat"
                      className="font-mono"
                      value={d.pattern}
                      onChange={(e) => up('pattern', e.target.value)}
                    />
                  </FormRow>
                </>
              )}
            </div>
          </fieldset>
          <fieldset className="grid gap-3 rounded-lg border p-3">
            <legend className="flex items-center gap-1 px-1 text-sm font-medium">
              <GitBranch className="size-3.5" />
              Show only when
            </legend>
            <div className="grid gap-3 sm:grid-cols-3">
              <NativeSelect
                aria-label="Condition field"
                value={d.condField}
                onChange={(e) => up('condField', e.target.value)}
              >
                <option value="">Always show</option>
                {earlier.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </NativeSelect>
              {d.condField && (
                <>
                  <NativeSelect aria-label="Operator" value={d.condOp} onChange={(e) => up('condOp', e.target.value)}>
                    {CONDITION_OPS.map((o) => (
                      <option key={o} value={o}>
                        {o}
                      </option>
                    ))}
                  </NativeSelect>
                  {!['truthy', 'falsy'].includes(d.condOp) && (
                    <Input aria-label="Value" value={d.condValue} onChange={(e) => up('condValue', e.target.value)} />
                  )}
                </>
              )}
            </div>
          </fieldset>
          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={d.isPublished} onCheckedChange={(v) => up('isPublished', v === true)} />
            Include in the next published version
          </label>
          <DialogFooter>
            <Button type="submit" disabled={save.isPending}>
              Save field
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
