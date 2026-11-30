/**
 * Quote estimator → “New requests” (routing) and “Quote form” (what the website's instant quote asks).
 * Everything here is validated by quoteEstimatorSchema and enforced by the API on every submission.
 */
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Plus, RefreshCw, UserRound, UserX } from 'lucide-react';
import { FIELD_MODES, type FieldMode, type QuoteEstimator } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Badge } from '@/components/ui/badge';
import { Grid2, NumberField, Section, TextAreaField, TextField, type Errors } from '@/components/cms/fields';
import { SortableList } from '@/components/cms/SortableList';
import { IconPicker, type IconName } from '@/components/cms/IconPicker';
import { HighlightInput } from '@/components/cms/HighlightInput';
import { raw } from '@/components/resource/ResourcePage';
import { cn, slugify } from '@/lib/utils';

type Path = (string | number)[];
type Props = { d: QuoteEstimator; set: (p: Path, v: unknown) => void; errors: Errors };
type TeamMember = { id: string; fullName: string; roleKey?: string; role?: string; isActive: boolean };

/** Stable option value from a label, unique within its list. */
const valueFor = (label: string, taken: string[]) => {
  const base = slugify(label).slice(0, 36) || 'option';
  let v = base;
  for (let n = 2; taken.includes(v); n++) v = `${base}-${n}`;
  return v;
};

// ---------------------------------------------------------------- routing
export function RoutingSection({ d, set, errors }: Props) {
  const team = useQuery({
    queryKey: ['team-all'],
    queryFn: () => raw('GET', '/admin/v1/users') as Promise<TeamMember[]>,
    staleTime: 60_000,
  });
  const eligible = (team.data ?? []).filter(
    (u) => u.isActive && ['editor', 'admin', 'super_admin'].includes(u.roleKey ?? u.role ?? ''),
  );
  const r = d.routing;
  const options = [
    {
      mode: 'unassigned',
      icon: UserX,
      title: 'Leave unassigned',
      text: 'New requests wait in Quotations for someone to pick them up.',
    },
    {
      mode: 'person',
      icon: UserRound,
      title: 'Always give to one person',
      text: 'Every new request is assigned to the person you choose.',
    },
    {
      mode: 'round_robin',
      icon: RefreshCw,
      title: 'Rotate between the team',
      text: 'Shared fairly: each request goes to whoever had one longest ago.',
    },
  ] as const;
  return (
    <Section
      id="routing"
      title="New requests"
      description="Who handles quote requests from the website. They get an email, and the request shows as theirs in Quotations."
    >
      <div className="grid gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Assignment rule">
        {options.map((o) => (
          <button
            key={o.mode}
            type="button"
            role="radio"
            aria-checked={r.mode === o.mode}
            onClick={() =>
              set(['routing'], {
                mode: o.mode,
                personId: o.mode === 'person' ? (r.personId ?? eligible[0]?.id ?? null) : null,
              })
            }
            className={cn(
              'grid gap-1 rounded-xl border bg-card p-3 text-left transition-colors hover:border-foreground/25',
              r.mode === o.mode && 'border-primary bg-secondary/40 ring-2 ring-primary/20',
            )}
          >
            <o.icon className={cn('size-4', r.mode === o.mode ? 'text-primary' : 'text-muted-foreground')} />
            <span className="text-[13px] font-semibold">{o.title}</span>
            <span className="text-xs text-muted-foreground">{o.text}</span>
          </button>
        ))}
      </div>
      {r.mode === 'person' && (
        <div className="grid max-w-sm gap-1.5">
          <label htmlFor="routing-person" className="text-[13px] font-medium">
            Assign to
          </label>
          <NativeSelect
            id="routing-person"
            value={r.personId ?? ''}
            onChange={(e) => set(['routing', 'personId'], e.target.value || null)}
            aria-invalid={!!errors['routing.personId']}
          >
            <option value="">Choose a person…</option>
            {eligible.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName}
              </option>
            ))}
          </NativeSelect>
          {errors['routing.personId'] && <p className="text-xs text-destructive">{errors['routing.personId']}</p>}
        </div>
      )}
      {r.mode === 'round_robin' && (
        <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
          <span className="text-muted-foreground">In the rotation:</span>
          {eligible.length ? (
            eligible.map((u) => <Badge key={u.id}>{u.fullName}</Badge>)
          ) : (
            <span className="text-warning">Nobody yet: invite an editor in Team & roles.</span>
          )}
        </div>
      )}
    </Section>
  );
}

// ---------------------------------------------------------------- quote form
const FIELD_LABELS: Record<keyof QuoteEstimator['form']['contact'], string> = {
  lastName: 'Last name',
  email: 'Email address',
  phone: 'Phone number',
  postcode: 'Postcode',
  callbackTime: 'Best time to call',
  notes: 'Anything else we should know?',
};
const MODE_LABEL: Record<FieldMode, string> = { required: 'Required', optional: 'Optional', hidden: 'Hidden' };

function ModeToggle({
  value,
  onChange,
  modes,
  label,
}: {
  value: FieldMode;
  onChange: (m: FieldMode) => void;
  modes: readonly FieldMode[];
  label: string;
}) {
  return (
    <div className="inline-flex rounded-lg border bg-muted/60 p-0.5" role="radiogroup" aria-label={label}>
      {modes.map((m) => (
        <button
          key={m}
          type="button"
          role="radio"
          aria-checked={value === m}
          onClick={() => onChange(m)}
          className={cn(
            'h-7 rounded-md px-2.5 text-xs font-medium text-muted-foreground hover:text-foreground',
            value === m && 'bg-card text-foreground shadow-card',
          )}
        >
          {MODE_LABEL[m]}
        </button>
      ))}
    </div>
  );
}

export function QuoteFormSections({ d, set, errors }: Props) {
  const f = d.form;
  const e = (p: string) => errors[`form.${p}`];
  const [pt, setPt] = React.useState<'domestic' | 'commercial'>('domestic');
  const steps = [
    ['property', 'Step 1'],
    ['rooms', 'Step 2'],
    ['options', 'Step 3'],
    ['details', 'Step 4'],
  ] as const;

  return (
    <>
      <Section
        id="form-steps"
        title="Quote form: steps"
        description="The four steps visitors go through on “Get a quote”. The label shows in the progress bar; the heading and intro sit above each step."
      >
        {steps.map(([k, n]) => (
          <div key={k} className="grid gap-3 rounded-xl border p-3.5">
            <p className="text-xs font-medium text-muted-foreground">{n}</p>
            <div className="grid gap-3 sm:grid-cols-[180px_1fr]">
              <TextField
                label="Progress label"
                max={40}
                value={f.steps[k].title}
                onChange={(v) => set(['form', 'steps', k, 'title'], v)}
                error={e(`steps.${k}.title`)}
              />
              <HighlightInput
                label="Heading"
                max={120}
                value={f.steps[k].heading}
                onChange={(v) => set(['form', 'steps', k, 'heading'], v)}
                error={e(`steps.${k}.heading`)}
              />
            </div>
            <TextField
              label="Intro"
              max={200}
              value={f.steps[k].intro}
              onChange={(v) => set(['form', 'steps', k, 'intro'], v)}
              error={e(`steps.${k}.intro`)}
            />
          </div>
        ))}
      </Section>

      <Section
        id="form-property"
        title="Quote form: property"
        description="The property types and sizes visitors pick from in step 1. Drag to reorder."
        actions={
          <div className="inline-flex rounded-lg border bg-muted/60 p-0.5" role="tablist">
            {(['domestic', 'commercial'] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={pt === t}
                onClick={() => setPt(t)}
                className={cn(
                  'h-7 rounded-md px-2.5 text-xs font-medium text-muted-foreground',
                  pt === t && 'bg-card text-foreground shadow-card',
                )}
              >
                {t === 'domestic' ? 'Homes' : 'Businesses'}
              </button>
            ))}
          </div>
        }
      >
        <div className="grid gap-2">
          <p className="text-[13px] font-medium">Property types</p>
          <SortableList
            compact
            items={f.buildingTypes[pt]}
            onChange={(v) => set(['form', 'buildingTypes', pt], v)}
            canRemove={f.buildingTypes[pt].length > 1}
            itemLabel={(b) => b.label || 'Property type'}
            render={(b, i) => (
              <div className="flex items-center gap-2">
                <div className="w-40 shrink-0">
                  <IconPicker
                    value={b.icon}
                    label={`Icon for ${b.label}`}
                    onChange={(icon: IconName) => set(['form', 'buildingTypes', pt, i, 'icon'], icon)}
                  />
                </div>
                <Input
                  value={b.label}
                  maxLength={60}
                  aria-label="Property type"
                  aria-invalid={!!e(`buildingTypes.${pt}.${i}.label`)}
                  onChange={(ev) => set(['form', 'buildingTypes', pt, i, 'label'], ev.target.value)}
                  className="h-9"
                />
              </div>
            )}
          />
          {f.buildingTypes[pt].length < 12 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-self-start"
              onClick={() =>
                set(
                  ['form', 'buildingTypes', pt],
                  [
                    ...f.buildingTypes[pt],
                    {
                      value: valueFor(
                        'new type',
                        f.buildingTypes[pt].map((x) => x.value),
                      ),
                      label: '',
                      icon: pt === 'domestic' ? 'home' : 'building',
                    },
                  ],
                )
              }
            >
              <Plus />
              Add property type
            </Button>
          )}
          {e(`buildingTypes.${pt}`) && <p className="text-xs text-destructive">{e(`buildingTypes.${pt}`)}</p>}
        </div>
        <div className="grid gap-2">
          <p className="text-[13px] font-medium">{pt === 'domestic' ? 'Sizes (bedrooms)' : 'Sizes (floor area)'}</p>
          <SortableList
            compact
            items={f.propertySizes[pt]}
            onChange={(v) => set(['form', 'propertySizes', pt], v)}
            canRemove={f.propertySizes[pt].length > 1}
            itemLabel={(x) => x.label || 'Size'}
            render={(x, i) => (
              <Input
                value={x.label}
                maxLength={60}
                aria-label="Size"
                aria-invalid={!!e(`propertySizes.${pt}.${i}.label`)}
                onChange={(ev) => set(['form', 'propertySizes', pt, i, 'label'], ev.target.value)}
                className="h-8"
              />
            )}
          />
          {f.propertySizes[pt].length < 8 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-self-start"
              onClick={() =>
                set(
                  ['form', 'propertySizes', pt],
                  [
                    ...f.propertySizes[pt],
                    {
                      value: valueFor(
                        'size',
                        f.propertySizes[pt].map((x) => x.value),
                      ),
                      label: '',
                    },
                  ],
                )
              }
            >
              <Plus />
              Add size
            </Button>
          )}
        </div>
        <p className="text-xs text-muted-foreground">
          Renaming an option keeps past requests linked to it; requests save the name the visitor saw.
        </p>
      </Section>

      <Section
        id="form-rooms"
        title="Quote form: rooms"
        description="Limits for the rooms step. Bigger projects are asked to call."
      >
        <Grid2>
          <NumberField
            label="Most rooms per request"
            min={1}
            max={20}
            value={f.maxRooms}
            onChange={(v) => set(['form', 'maxRooms'], v === undefined ? 1 : Math.round(v))}
            error={e('maxRooms')}
          />
          <NumberField
            label="Longest room side"
            suffix="m"
            min={5}
            max={200}
            value={f.maxRoomLengthM}
            onChange={(v) => set(['form', 'maxRoomLengthM'], v ?? 60)}
            error={e('maxRoomLengthM')}
            hint="Longer measurements are rejected as typing mistakes."
          />
        </Grid2>
      </Section>

      <Section
        id="form-contact"
        title="Quote form: contact details"
        description="Which details are asked in the last step. First name and agreement are always required. Set both email and phone to Optional to let visitors give either one (at least one is still needed)."
      >
        <ul className="grid gap-1.5">
          {(Object.keys(FIELD_LABELS) as (keyof typeof FIELD_LABELS)[]).map((k) => (
            <li key={k} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2">
              <span className="text-[13px] font-medium">{FIELD_LABELS[k]}</span>
              <ModeToggle
                label={FIELD_LABELS[k]}
                value={f.contact[k] as FieldMode}
                modes={k === 'notes' ? (['optional', 'hidden'] as const) : FIELD_MODES}
                onChange={(m) => set(['form', 'contact', k], m)}
              />
            </li>
          ))}
        </ul>
        {(e('contact.phone') || e('contact')) && (
          <p className="text-xs text-destructive">{e('contact.phone') ?? e('contact')}</p>
        )}
        {f.contact.callbackTime !== 'hidden' && (
          <div className="grid gap-2">
            <p className="text-[13px] font-medium">Call-back times</p>
            <SortableList
              compact
              items={f.callbackTimes}
              onChange={(v) => set(['form', 'callbackTimes'], v)}
              canRemove={f.callbackTimes.length > 1}
              itemLabel={(t) => t.label || 'Time'}
              render={(t, i) => (
                <div className="grid gap-2 sm:grid-cols-2">
                  <Input
                    value={t.label}
                    maxLength={30}
                    aria-label="Time"
                    placeholder="Morning"
                    aria-invalid={!!e(`callbackTimes.${i}.label`)}
                    onChange={(ev) => set(['form', 'callbackTimes', i, 'label'], ev.target.value)}
                    className="h-8"
                  />
                  <Input
                    value={t.hint}
                    maxLength={40}
                    aria-label="Hours"
                    placeholder="e.g. 8am – 12pm (optional)"
                    onChange={(ev) => set(['form', 'callbackTimes', i, 'hint'], ev.target.value)}
                    className="h-8"
                  />
                </div>
              )}
            />
            {f.callbackTimes.length < 8 && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="justify-self-start"
                onClick={() =>
                  set(
                    ['form', 'callbackTimes'],
                    [
                      ...f.callbackTimes,
                      {
                        value: valueFor(
                          'time',
                          f.callbackTimes.map((x) => x.value),
                        ),
                        label: '',
                        hint: '',
                      },
                    ],
                  )
                }
              >
                <Plus />
                Add time
              </Button>
            )}
          </div>
        )}
      </Section>

      <Section
        id="form-messages"
        title="Quote form: wording"
        description="The reassurance box, the agreement tick-box and the thank-you screen."
      >
        <div className="grid gap-2">
          <p className="text-[13px] font-medium">“Our promise to you” points</p>
          {f.promises.length > 0 && (
            <SortableList
              compact
              items={f.promises}
              onChange={(v) => set(['form', 'promises'], v)}
              itemLabel={(t, i) => `Promise ${i + 1}`}
              render={(t, i) => (
                <Input
                  value={t}
                  maxLength={60}
                  aria-label={`Promise ${i + 1}`}
                  onChange={(ev) => set(['form', 'promises', i], ev.target.value)}
                  className="h-8"
                />
              )}
            />
          )}
          {f.promises.length < 4 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="justify-self-start"
              onClick={() => set(['form', 'promises'], [...f.promises, ''])}
            >
              <Plus />
              Add promise
            </Button>
          )}
        </div>
        <TextAreaField
          label="Agreement tick-box"
          rows={2}
          max={300}
          value={f.consentText}
          onChange={(v) => set(['form', 'consentText'], v)}
          error={e('consentText')}
          hint="Visitors must tick this to send a request."
        />
        <TextField
          label="Thank-you heading"
          max={80}
          value={f.successTitle}
          onChange={(v) => set(['form', 'successTitle'], v)}
          error={e('successTitle')}
        />
        <TextAreaField
          label="Thank-you message"
          rows={2}
          max={300}
          value={f.successMessage}
          onChange={(v) => set(['form', 'successMessage'], v)}
          error={e('successMessage')}
        />
      </Section>
    </>
  );
}
