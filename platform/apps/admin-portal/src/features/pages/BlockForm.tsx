/** Renders the edit form for one block from its definition (block-defs.ts). */
import * as React from 'react';
import {
  ArrowDown,
  ArrowUp,
  ChevronDown,
  ImageIcon,
  Map as MapIcon,
  Palette,
  Plus,
  Shapes,
  Trash2,
  X,
} from 'lucide-react';
import type { Block, BlockMedia, Cta } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import {
  FieldShell,
  NumberField,
  SelectField,
  SwitchField,
  TextAreaField,
  TextField,
  hasErrorUnder,
  type Errors,
} from '@/components/cms/fields';
import { RichTextEditor } from '@/components/cms/RichTextEditor';
import { MediaPickerDialog } from '@/features/media/MediaLibrary';
import { IllustrationPickerDialog, illustrationUrl } from '@/features/media/IllustrationPicker';
import { cn } from '@/lib/utils';
import { BLOCKS, BUTTON_OPTIONS, SCENE_OPTIONS, type Field } from './block-defs';

type Obj = Record<string, unknown>;

const move = <T,>(arr: T[], from: number, to: number) => {
  const next = [...arr];
  const [x] = next.splice(from, 1);
  next.splice(to, 0, x!);
  return next;
};

function ArrayToolbar({
  index,
  count,
  onMove,
  onRemove,
  canRemove,
}: {
  index: number;
  count: number;
  onMove: (to: number) => void;
  onRemove: () => void;
  canRemove: boolean;
}) {
  return (
    <span className="flex items-center gap-0.5" onClick={(e) => e.stopPropagation()}>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Move up"
        disabled={index === 0}
        onClick={() => onMove(index - 1)}
      >
        <ArrowUp />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Move down"
        disabled={index === count - 1}
        onClick={() => onMove(index + 1)}
      >
        <ArrowDown />
      </Button>
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        aria-label="Remove"
        disabled={!canRemove}
        className="hover:text-destructive"
        onClick={onRemove}
      >
        <Trash2 />
      </Button>
    </span>
  );
}

// ---------------------------------------------------------------- buttons (CTAs)
function CtaList({
  value,
  onChange,
  min,
  max,
  label,
  errors,
  path,
}: {
  value: Cta[];
  onChange: (v: Cta[]) => void;
  min: number;
  max: number;
  label: string;
  errors: Errors;
  path: string;
}) {
  const list = value ?? [];
  return (
    <FieldShell
      id={`${path}-ctas`}
      label={label}
      error={errors[path]}
      hint={`${min ? `At least ${min}, ` : 'Up to '}${max} buttons. Links: /page, https://…, tel:… or {phoneHref}; labels may use {phone}.`}
    >
      <div className="grid gap-2">
        {list.map((c, i) => (
          <div
            key={i}
            className="grid gap-2 rounded-lg border bg-muted/30 p-2.5 sm:grid-cols-[1fr_1.3fr_120px_auto] sm:items-start"
          >
            <div className="grid gap-1">
              <Input
                aria-label={`Button ${i + 1} label`}
                placeholder="Label"
                value={c.label}
                onChange={(e) => onChange(list.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))}
                aria-invalid={!!errors[`${path}.${i}.label`]}
              />
              {errors[`${path}.${i}.label`] && (
                <span className="text-xs text-destructive">{errors[`${path}.${i}.label`]}</span>
              )}
            </div>
            <div className="grid gap-1">
              <Input
                aria-label={`Button ${i + 1} link`}
                placeholder="/get-a-quote"
                className="font-mono text-[12.5px]"
                value={c.href}
                onChange={(e) => onChange(list.map((x, j) => (j === i ? { ...x, href: e.target.value } : x)))}
                aria-invalid={!!errors[`${path}.${i}.href`]}
              />
              {errors[`${path}.${i}.href`] && (
                <span className="text-xs text-destructive">{errors[`${path}.${i}.href`]}</span>
              )}
            </div>
            <NativeSelect
              aria-label={`Button ${i + 1} style`}
              value={c.variant ?? 'primary'}
              onChange={(e) =>
                onChange(list.map((x, j) => (j === i ? { ...x, variant: e.target.value as Cta['variant'] } : x)))
              }
            >
              {BUTTON_OPTIONS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </NativeSelect>
            <ArrayToolbar
              index={i}
              count={list.length}
              canRemove={list.length > min}
              onMove={(to) => onChange(move(list, i, to))}
              onRemove={() => onChange(list.filter((_, j) => j !== i))}
            />
          </div>
        ))}
        {list.length < max && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="justify-self-start"
            onClick={() => onChange([...list, { label: '', href: '', variant: list.length ? 'secondary' : 'primary' }])}
          >
            <Plus />
            Add button
          </Button>
        )}
      </div>
    </FieldShell>
  );
}

// ---------------------------------------------------------------- picture
function MediaField({
  value,
  onChange,
  label,
  optional,
  errors,
  path,
}: {
  value: BlockMedia | undefined;
  onChange: (v: BlockMedia | undefined) => void;
  label: string;
  optional?: boolean;
  errors: Errors;
  path: string;
}) {
  const [picker, setPicker] = React.useState(false);
  const [library, setLibrary] = React.useState(false);
  const kind = value?.kind ?? 'none';
  const set = (k: string) => {
    if (k === 'none') onChange(undefined);
    else if (k === 'scene') onChange({ kind: 'scene', name: 'angled' });
    else if (k === 'map') onChange({ kind: 'map' });
    else if (k === 'illustration') setLibrary(true);
    else setPicker(true);
  };
  const tabs = [
    ...(optional ? [{ k: 'none', label: 'None', icon: X }] : []),
    { k: 'illustration', label: 'Illustration library', icon: Palette },
    { k: 'scene', label: 'Built-in art', icon: Shapes },
    { k: 'image', label: 'Photo', icon: ImageIcon },
    { k: 'map', label: 'Coverage map', icon: MapIcon },
  ];
  return (
    <FieldShell id={`${path}-media`} label={label} error={errors[path] ?? errors[`${path}.url`]}>
      <div className="grid gap-3 rounded-lg border bg-muted/30 p-3">
        <div
          className="inline-flex flex-wrap gap-1 justify-self-start rounded-lg border bg-card p-0.5"
          role="radiogroup"
          aria-label={`${label} type`}
        >
          {tabs.map(({ k, label: l, icon: I }) => (
            <button
              key={k}
              type="button"
              role="radio"
              aria-checked={kind === k}
              onClick={() => set(k)}
              className={cn(
                'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground',
                kind === k && 'bg-secondary text-secondary-foreground',
              )}
            >
              <I className="size-3.5" />
              {l}
            </button>
          ))}
        </div>
        {value?.kind === 'illustration' && (
          <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
            <button
              type="button"
              onClick={() => setLibrary(true)}
              className="group relative grid aspect-[4/3] place-items-center overflow-hidden rounded-lg border bg-white p-2"
              aria-label="Choose another illustration"
            >
              <img src={illustrationUrl(value.name)} alt="" className="max-h-full max-w-full" />
              <span className="absolute inset-0 grid place-items-center bg-black/50 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                Change
              </span>
            </button>
            <TextField
              label="Alt text"
              max={160}
              value={value.alt}
              onChange={(alt) => onChange({ ...value, alt })}
              error={errors[`${path}.alt`]}
              hint="Optional for decorative artwork. Describe it if it adds meaning."
            />
          </div>
        )}
        {value?.kind === 'scene' && (
          <SelectField
            label="Built-in art"
            value={value.name}
            onChange={(v) => v && onChange({ kind: 'scene', name: v as typeof value.name })}
            options={SCENE_OPTIONS}
          />
        )}
        {value?.kind === 'map' && (
          <p className="text-xs text-muted-foreground">Shows the illustrated map of the areas you cover.</p>
        )}
        {value?.kind === 'image' && (
          <div className="grid gap-3 sm:grid-cols-[120px_1fr]">
            <button
              type="button"
              onClick={() => setPicker(true)}
              className="group relative aspect-[4/3] overflow-hidden rounded-lg border bg-card"
              aria-label="Replace image"
            >
              {value.url ? (
                <img src={value.url} alt="" className="size-full object-cover" />
              ) : (
                <ImageIcon className="m-auto size-5 text-muted-foreground" />
              )}
              <span className="absolute inset-0 grid place-items-center bg-black/50 text-xs font-medium text-white opacity-0 transition-opacity group-hover:opacity-100">
                Replace
              </span>
            </button>
            <TextField
              label="Alt text"
              max={160}
              value={value.alt}
              onChange={(alt) => onChange({ ...value, alt })}
              error={errors[`${path}.alt`]}
              hint="Describe the photo for Google and screen readers."
            />
          </div>
        )}
      </div>
      <IllustrationPickerDialog
        open={library}
        onOpenChange={setLibrary}
        current={value?.kind === 'illustration' ? value.name : undefined}
        onPick={(i) =>
          onChange({ kind: 'illustration', name: i.name, alt: value?.kind === 'illustration' ? value.alt : '' })
        }
      />
      <MediaPickerDialog
        open={picker}
        onOpenChange={setPicker}
        onPick={(m) =>
          onChange({
            kind: 'image',
            url: m.url,
            alt: (value?.kind === 'image' && value.alt) || m.alt,
            width: m.width ?? undefined,
            height: m.height ?? undefined,
          })
        }
      />
    </FieldShell>
  );
}

// ---------------------------------------------------------------- string list (badges, brands)
function StringList({
  value,
  onChange,
  label,
  itemLabel,
  max,
  maxLength,
  hint,
  errors,
  path,
}: {
  value: string[];
  onChange: (v: string[]) => void;
  label: string;
  itemLabel: string;
  max: number;
  maxLength: number;
  hint?: string;
  errors: Errors;
  path: string;
}) {
  const [draft, setDraft] = React.useState('');
  const list = value ?? [];
  const add = () => {
    const v = draft.trim();
    if (!v || list.length >= max) return;
    onChange([...list, v.slice(0, maxLength)]);
    setDraft('');
  };
  return (
    <FieldShell
      id={`${path}-list`}
      label={label}
      error={errors[path]}
      hint={hint ?? `Up to ${max}. Press Enter to add.`}
    >
      <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-input bg-card p-1.5 shadow-card focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20">
        {list.map((s, i) => (
          <span
            key={`${s}-${i}`}
            className={cn(
              'inline-flex h-7 items-center gap-1 rounded-md border bg-muted pl-2 pr-1 text-xs font-medium',
              errors[`${path}.${i}`] && 'border-destructive',
            )}
          >
            {s}
            <button
              type="button"
              aria-label={`Remove ${s}`}
              className="grid size-5 place-items-center rounded text-muted-foreground hover:bg-background hover:text-foreground"
              onClick={() => onChange(list.filter((_, j) => j !== i))}
            >
              <X className="size-3" />
            </button>
          </span>
        ))}
        {list.length < max && (
          <input
            value={draft}
            maxLength={maxLength}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ',') {
                e.preventDefault();
                add();
              } else if (e.key === 'Backspace' && !draft && list.length) onChange(list.slice(0, -1));
            }}
            onBlur={add}
            placeholder={`Add ${itemLabel.toLowerCase()}…`}
            aria-label={`Add ${itemLabel.toLowerCase()}`}
            className="h-7 min-w-28 flex-1 bg-transparent px-1.5 text-[13px] outline-none placeholder:text-muted-foreground"
          />
        )}
      </div>
    </FieldShell>
  );
}

// ---------------------------------------------------------------- repeatable items
function ItemList({
  field,
  value,
  onChange,
  errors,
  path,
}: {
  field: Extract<Field, { kind: 'list' }>;
  value: Obj[];
  onChange: (v: Obj[]) => void;
  errors: Errors;
  path: string;
}) {
  const list = value ?? [];
  const [open, setOpen] = React.useState<number | null>(list.length === 1 ? 0 : null);
  return (
    <FieldShell id={`${path}-items`} label={`${field.label} (${list.length})`} error={errors[path]}>
      <div className="grid gap-1.5">
        {list.map((item, i) => {
          const bad = hasErrorUnder(errors, `${path}.${i}`);
          const isOpen = open === i;
          return (
            <div key={i} className={cn('rounded-lg border bg-card', bad && 'border-destructive/60')}>
              <div className="flex items-center gap-2 py-1 pl-3 pr-1">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left text-[13px]"
                  onClick={() => setOpen(isOpen ? null : i)}
                  aria-expanded={isOpen}
                >
                  <ChevronDown
                    className={cn(
                      'size-3.5 shrink-0 text-muted-foreground transition-transform',
                      !isOpen && '-rotate-90',
                    )}
                  />
                  <span className="text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                  <span className={cn('truncate font-medium', bad && 'text-destructive')}>{field.summary(item)}</span>
                </button>
                <ArrayToolbar
                  index={i}
                  count={list.length}
                  canRemove={list.length > field.min}
                  onMove={(to) => {
                    onChange(move(list, i, to));
                    setOpen(to);
                  }}
                  onRemove={() => {
                    onChange(list.filter((_, j) => j !== i));
                    setOpen(null);
                  }}
                />
              </div>
              {isOpen && (
                <div className="grid gap-3 border-t p-3">
                  <Fields
                    fields={field.fields}
                    value={item}
                    onChange={(v) => onChange(list.map((x, j) => (j === i ? v : x)))}
                    errors={errors}
                    path={`${path}.${i}`}
                  />
                </div>
              )}
            </div>
          );
        })}
        {list.length < field.max && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="justify-self-start"
            onClick={() => {
              onChange([...list, field.create()]);
              setOpen(list.length);
            }}
          >
            <Plus />
            Add {field.itemLabel.toLowerCase()}
          </Button>
        )}
      </div>
    </FieldShell>
  );
}

// ---------------------------------------------------------------- generic renderer
export function Fields({
  fields,
  value,
  onChange,
  errors,
  path,
}: {
  fields: Field[];
  value: Obj;
  onChange: (v: Obj) => void;
  errors: Errors;
  path: string;
}) {
  const set = (key: string, v: unknown) => {
    const next = { ...value };
    if (v === undefined) delete next[key];
    else next[key] = v;
    onChange(next);
  };
  const p = (k: string) => (path ? `${path}.${k}` : k);
  return (
    <>
      {fields.map((f) => {
        const err = errors[p(f.key)];
        switch (f.kind) {
          case 'text':
            return (
              <TextField
                key={f.key}
                label={f.label}
                hint={f.hint}
                max={f.max}
                placeholder={f.placeholder}
                value={value[f.key] as string}
                onChange={(v) => set(f.key, v)}
                error={err}
              />
            );
          case 'textarea':
            return (
              <TextAreaField
                key={f.key}
                label={f.label}
                hint={f.hint}
                max={f.max}
                rows={f.rows}
                value={value[f.key] as string}
                onChange={(v) => set(f.key, v)}
                error={err}
              />
            );
          case 'rich':
            return (
              <RichTextEditor
                key={f.key}
                label={f.label}
                hint={f.hint}
                value={(value[f.key] as string) ?? ''}
                onChange={(v) => set(f.key, v)}
                error={err}
              />
            );
          case 'bool':
            return (
              <SwitchField
                key={f.key}
                label={f.label}
                hint={f.hint}
                value={value[f.key] as boolean}
                onChange={(v) => set(f.key, v)}
                error={err}
              />
            );
          case 'select':
            return (
              <SelectField
                key={f.key}
                label={f.label}
                hint={f.hint}
                options={f.options}
                placeholder={f.optional ? '—' : undefined}
                value={value[f.key] as string}
                onChange={(v) => set(f.key, v)}
                error={err}
              />
            );
          case 'number':
            return (
              <NumberField
                key={f.key}
                label={f.label}
                hint={f.hint}
                min={f.min}
                max={f.max}
                value={value[f.key] as number}
                onChange={(v) => set(f.key, v)}
                error={err}
              />
            );
          case 'ctas':
            return (
              <CtaList
                key={f.key}
                label={f.label}
                min={f.min}
                max={f.max}
                value={value[f.key] as Cta[]}
                onChange={(v) => set(f.key, v)}
                errors={errors}
                path={p(f.key)}
              />
            );
          case 'media':
            return (
              <MediaField
                key={f.key}
                label={f.label}
                optional={f.optional}
                value={value[f.key] as BlockMedia | undefined}
                onChange={(v) => set(f.key, v)}
                errors={errors}
                path={p(f.key)}
              />
            );
          case 'strings':
            return (
              <StringList
                key={f.key}
                label={f.label}
                itemLabel={f.itemLabel}
                max={f.max}
                maxLength={f.maxLength}
                hint={f.hint}
                value={value[f.key] as string[]}
                onChange={(v) => set(f.key, v)}
                errors={errors}
                path={p(f.key)}
              />
            );
          case 'list':
            return (
              <ItemList
                key={f.key}
                field={f}
                value={value[f.key] as Obj[]}
                onChange={(v) => set(f.key, v)}
                errors={errors}
                path={p(f.key)}
              />
            );
        }
      })}
    </>
  );
}

export function BlockForm({
  block,
  onChange,
  errors,
  path,
}: {
  block: Block;
  onChange: (b: Block) => void;
  errors: Errors;
  path: string;
}) {
  const def = BLOCKS[block.type];
  return (
    <div className="grid gap-4">
      {def.fields.length === 0 ? (
        <div className="rounded-lg border border-dashed bg-muted/30 p-4 text-[13px] text-muted-foreground">
          {def.description} Nothing to set here: the content updates itself.
        </div>
      ) : (
        <Fields
          fields={def.fields}
          value={block as unknown as Obj}
          onChange={(v) => onChange(v as unknown as Block)}
          errors={errors}
          path={path}
        />
      )}
      <details className="group rounded-lg border bg-card">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-3 py-2.5 text-[13px] font-medium text-muted-foreground hover:text-foreground">
          <ChevronDown className="size-3.5 -rotate-90 transition-transform group-open:rotate-0" />
          Advanced
        </summary>
        <div className="grid gap-3 border-t p-3">
          <TextField
            label="Anchor"
            mono
            max={40}
            value={block.anchor ?? ''}
            onChange={(v) => onChange({ ...block, anchor: v || undefined } as Block)}
            error={errors[`${path}.anchor`]}
            hint={
              block.anchor
                ? `Link to this section with #${block.anchor}`
                : 'Optional. Lets menus and buttons jump here, e.g. “faq” → #faq.'
            }
          />
        </div>
      </details>
    </div>
  );
}
