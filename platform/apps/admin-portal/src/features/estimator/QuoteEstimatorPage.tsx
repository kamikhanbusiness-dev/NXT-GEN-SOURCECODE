/**
 * Online quote estimator: every price, label and multiplier the website's "Get a quote" wizard uses.
 * Option keys are fixed (stored with submissions); everything shown or charged is editable here.
 */
import * as React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ExternalLink } from 'lucide-react';
import { UNIT_SIZE_KEYS, quoteEstimatorSchema, type PriceRange, type QuoteEstimator } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Switch } from '@/components/ui/switch';
import { SectionNav } from '@/components/common/SectionNav';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState } from '@/components/common/ErrorState';
import {
  Grid2,
  NumberField,
  NumberInput,
  Section,
  SwitchField,
  hasErrorUnder,
  issuesToErrors,
  setIn,
  type Errors,
} from '@/components/cms/fields';
import { raw } from '@/components/resource/ResourcePage';
import { useAuth } from '@/lib/auth';
import { toastError } from '@/lib/toast-error';
import { ago, cn } from '@/lib/utils';
import { siteUrl } from '@/features/pages/api';
import { SaveBar, useDirtyGuard } from '@/features/site/SiteSettingsPage';
import { QuoteFormSections } from './QuoteFormSections';
import { EstimatorPreview } from './EstimatorPreview';

type Versioned = { data: QuoteEstimator; version: number; updatedAt: string };
type Path = (string | number)[];

function RangeInput({
  value,
  onChange,
  error,
  label,
  fluid = false,
}: {
  value: PriceRange | undefined;
  onChange: (v: PriceRange | undefined) => void;
  error?: string;
  label: string;
  /** Fill the available width (inside small cards) instead of fixed-width boxes. */
  fluid?: boolean;
}) {
  const [min, max] = value ?? [undefined, undefined];
  const box = fluid ? 'w-full min-w-0' : 'w-full sm:w-[104px]';
  return (
    <div className="grid min-w-0 gap-1">
      <div className="flex items-center gap-1.5">
        <NumberInput
          aria-label={`${label}: lowest £`}
          prefix="£"
          value={min}
          onChange={(v) => onChange([v ?? 0, max ?? v ?? 0])}
          invalid={!!error}
          className={box}
        />
        <span className="text-xs text-muted-foreground" aria-hidden>
          –
        </span>
        <NumberInput
          aria-label={`${label}: highest £`}
          prefix="£"
          value={max}
          onChange={(v) => onChange([min ?? 0, v ?? 0])}
          invalid={!!error}
          className={box}
        />
      </div>
      {error && <span className="text-xs text-destructive">{error}</span>}
    </div>
  );
}

function OptionTable({
  title,
  description,
  rows,
  columns,
  id,
}: {
  title: string;
  description: string;
  id: string;
  rows: { key: string; cells: React.ReactNode[] }[];
  columns: string[];
}) {
  return (
    <Section id={id} title={title} description={description}>
      {/* Table from sm up; on phones each row stacks into a labelled mini card. */}
      <div className="-my-1 sm:-mx-5 sm:overflow-x-auto">
        <table className="w-full text-[12.5px] max-sm:block sm:min-w-[560px]">
          <thead className="max-sm:hidden">
            <tr className="border-b text-[11.5px] text-muted-foreground">
              {columns.map((c, i) => (
                <th
                  key={c}
                  className={cn(
                    'h-8 px-3 text-left font-medium',
                    i === 0 && 'pl-5',
                    i === columns.length - 1 && 'pr-5',
                  )}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="max-sm:grid max-sm:gap-2.5">
            {rows.map((r) => (
              <tr
                key={r.key}
                className="border-b last:border-0 max-sm:grid max-sm:gap-2.5 max-sm:rounded-lg max-sm:border max-sm:bg-muted/30 max-sm:p-3 max-sm:last:border"
              >
                {r.cells.map((c, i) => (
                  <td
                    key={i}
                    data-label={columns[i]}
                    className={cn(
                      'px-3 py-2 align-top max-sm:grid max-sm:gap-1 max-sm:p-0 max-sm:before:text-[11px] max-sm:before:font-medium max-sm:before:text-muted-foreground max-sm:before:content-[attr(data-label)]',
                      i === 0 && 'sm:pl-5',
                      i === r.cells.length - 1 && 'sm:pr-5',
                    )}
                  >
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Section>
  );
}

const NAV = [
  ['form-steps', 'Form steps'],
  ['form-property', 'Property options'],
  ['form-rooms', 'Room limits'],
  ['form-contact', 'Contact details'],
  ['form-messages', 'Form wording'],
  ['general', 'General'],
  ['units', 'Unit types'],
  ['install', 'Installation'],
  ['pipework', 'Pipework'],
  ['mounting', 'Outdoor unit'],
  ['access', 'Access'],
  ['electrics', 'Electrics'],
  ['addons', 'Add-ons'],
  ['rooms', 'Room types'],
  ['cooling', 'Sizing rules'],
] as const;

export function QuoteEstimatorPage() {
  const qc = useQueryClient();
  const { can } = useAuth();
  const canEdit = can('admin');
  const q = useQuery({
    queryKey: ['quote-estimator'],
    queryFn: () => raw('GET', '/admin/v1/quote-estimator') as Promise<Versioned>,
    refetchOnWindowFocus: false,
  });
  const [d, setD] = React.useState<QuoteEstimator | null>(null);
  // jsonb re-sorts object keys; parsing restores the schema's (display) order.
  const original = React.useMemo(() => {
    if (!q.data) return null;
    const r = quoteEstimatorSchema.safeParse(q.data.data);
    return r.success ? r.data : q.data.data;
  }, [q.data]);
  React.useEffect(() => {
    if (original) setD(structuredClone(original));
  }, [original]);
  const parsed = React.useMemo(() => (d ? quoteEstimatorSchema.safeParse(d) : null), [d]);
  const errors: Errors = parsed && !parsed.success ? issuesToErrors(parsed.error.issues) : {};
  const dirty = !!d && !!original && JSON.stringify(d) !== JSON.stringify(original);
  useDirtyGuard(dirty);

  const save = useMutation({
    mutationFn: () =>
      raw('PUT', '/admin/v1/quote-estimator', { version: q.data!.version, data: parsed!.data }) as Promise<Versioned>,
    onSuccess: (r) => {
      qc.setQueryData(['quote-estimator'], r);
      toast.success('Estimator saved', {
        description: 'The online quote uses the new prices within a few seconds.',
        action: { label: 'Try it', onClick: () => window.open(siteUrl('/get-a-quote'), '_blank', 'noopener') },
      });
    },
    onError: toastError,
  });

  if (q.error)
    return (
      <div className="rounded-xl border bg-card">
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </div>
    );
  if (!d) return <Skeleton className="h-[600px] rounded-xl" />;

  const set = (p: Path, v: unknown) => setD((x) => setIn(x!, p, v));
  const e = (p: Path) => errors[p.join('.')];
  const label = (p: Path) => (
    <Input
      aria-label="Label"
      value={(p.reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], d) as string) ?? ''}
      onChange={(ev) => set(p, ev.target.value)}
      aria-invalid={!!e(p)}
      className="min-w-40"
    />
  );
  const range = (p: Path, l: string, fluid = false) => (
    <RangeInput
      fluid={fluid}
      label={l}
      value={p.reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], d) as PriceRange}
      onChange={(v) => set(p, v)}
      error={e(p)}
    />
  );
  const mult = (p: Path, l: string) => (
    <NumberInput
      aria-label={l}
      step={0.05}
      value={p.reduce<unknown>((o, k) => (o as Record<string, unknown>)[k], d) as number}
      onChange={(v) => set(p, v)}
      invalid={!!e(p)}
      className="w-24"
    />
  );
  const keysOf = <T extends object>(o: T) => Object.keys(o) as (keyof T & string)[];

  return (
    <>
      <PageHeader
        title="Quote estimator"
        description="Everything about the website’s instant quote: what the form asks and the prices (visitors see a range, so give each price a lowest and highest figure)."
        meta={<span>Last saved {ago(q.data!.updatedAt)}</span>}
        actions={
          <>
            <EstimatorPreview data={d} dirty={dirty} />
            <Button variant="outline" asChild>
              <a href={siteUrl('/get-a-quote')} target="_blank" rel="noreferrer">
                <ExternalLink />
                Open the quote page
              </a>
            </Button>
          </>
        }
      />
      {!canEdit && (
        <p className="mb-4 rounded-lg border bg-muted/50 px-3 py-2 text-[13px] text-muted-foreground">
          Only admins can change prices. You can view them.
        </p>
      )}
      <div className="grid items-start gap-6 xl:grid-cols-[180px_minmax(0,1fr)]">
        <SectionNav items={NAV} className="hidden xl:sticky xl:top-16 xl:block xl:max-h-[calc(100dvh-6rem)]" />

        <fieldset disabled={!canEdit} className="grid min-w-0 gap-5 pb-24">
          <QuoteFormSections d={d} set={set} errors={errors} />
          <Section id="general" title="General">
            <SwitchField
              label="Prices include VAT"
              hint="Shown to visitors next to the estimate."
              value={d.pricesIncludeVat}
              onChange={(v) => set(['pricesIncludeVat'], v)}
            />
            <Grid2>
              <NumberField
                label="Minimum installation price"
                prefix="£"
                value={d.minimumInstallPrice}
                onChange={(v) => set(['minimumInstallPrice'], v ?? 0)}
                error={e(['minimumInstallPrice'])}
                hint="The estimate never shows less than this. 0 turns it off."
              />
              <NumberField
                label="Round figures to the nearest"
                prefix="£"
                value={d.roundTo}
                onChange={(v) => set(['roundTo'], v ?? 1)}
                error={e(['roundTo'])}
                hint="e.g. 50 → £1,650 instead of £1,637."
              />
            </Grid2>
            <Grid2>
              <NumberField
                label="Domestic price factor"
                step={0.01}
                value={d.propertyMultiplier.domestic}
                onChange={(v) => set(['propertyMultiplier', 'domestic'], v)}
                error={e(['propertyMultiplier', 'domestic'])}
              />
              <NumberField
                label="Commercial price factor"
                step={0.01}
                value={d.propertyMultiplier.commercial}
                onChange={(v) => set(['propertyMultiplier', 'commercial'], v)}
                error={e(['propertyMultiplier', 'commercial'])}
                hint="1.12 = commercial jobs cost 12% more."
              />
            </Grid2>
          </Section>

          <Section
            id="units"
            title="Unit types"
            description="Equipment and standard installation. The system price is per outdoor unit; indoor unit prices depend on size. Leave a size empty if you don’t sell it."
          >
            {keysOf(d.unitTypes).map((k) => {
              const u = d.unitTypes[k];
              const base: Path = ['unitTypes', k];
              return (
                <div
                  key={k}
                  className={cn(
                    'grid gap-4 rounded-xl border p-4',
                    hasErrorUnder(errors, base.join('.')) && 'border-destructive/50',
                  )}
                >
                  <div className="grid gap-3 sm:grid-cols-[1fr_1.6fr_150px]">
                    <label className="grid gap-1.5 text-[13px] font-medium">
                      Name
                      {label([...base, 'label'])}
                    </label>
                    <label className="grid gap-1.5 text-[13px] font-medium">
                      Description
                      <Input value={u.description} onChange={(ev) => set([...base, 'description'], ev.target.value)} />
                    </label>
                    <label className="grid gap-1.5 text-[13px] font-medium">
                      Indoor units per system
                      <NumberInput
                        value={u.maxIndoorUnitsPerSystem}
                        onChange={(v) => set([...base, 'maxIndoorUnitsPerSystem'], v)}
                        invalid={!!e([...base, 'maxIndoorUnitsPerSystem'])}
                      />
                    </label>
                  </div>
                  <div className="grid gap-1.5">
                    <span className="text-[13px] font-medium">System price (per outdoor unit)</span>
                    {range([...base, 'systemBase'], `${u.label} system`)}
                  </div>
                  <div className="grid gap-2">
                    <span className="text-[13px] font-medium">Indoor unit price by size</span>
                    <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                      {UNIT_SIZE_KEYS.map((size) => {
                        const v = u.perIndoorUnit[size];
                        return (
                          <div
                            key={size}
                            className={cn('grid min-w-0 gap-2 rounded-lg border p-2.5', !v && 'bg-muted/40')}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[13px] font-medium tabular-nums">{size} kW</span>
                              <span className="flex items-center gap-2">
                                {!v && <span className="text-xs text-muted-foreground">Not sold</span>}
                                <Switch
                                  aria-label={`Sell ${size} kW ${u.label}`}
                                  checked={!!v}
                                  onCheckedChange={(on) =>
                                    set([...base, 'perIndoorUnit', size], on ? [0, 0] : undefined)
                                  }
                                />
                              </span>
                            </div>
                            {v && range([...base, 'perIndoorUnit', size], `${u.label} ${size} kW`, true)}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              );
            })}
          </Section>

          <OptionTable
            id="install"
            title="Installation type"
            description="Charged per outdoor unit; the factor scales equipment and labour."
            columns={['Option', 'Hint', 'Extra per system', 'Factor']}
            rows={keysOf(d.installType).map((k) => ({
              key: k,
              cells: [
                label(['installType', k, 'label']),
                <Input
                  key="h"
                  value={d.installType[k].hint}
                  onChange={(ev) => set(['installType', k, 'hint'], ev.target.value)}
                  className="min-w-44"
                />,
                range(['installType', k, 'perSystem'], d.installType[k].label),
                mult(['installType', k, 'multiplier'], `${d.installType[k].label} factor`),
              ],
            }))}
          />
          <OptionTable
            id="pipework"
            title="Pipework length"
            description="Charged per outdoor unit."
            columns={['Option', 'Extra per system']}
            rows={keysOf(d.pipework).map((k) => ({
              key: k,
              cells: [label(['pipework', k, 'label']), range(['pipework', k, 'perSystem'], d.pipework[k].label)],
            }))}
          />
          <OptionTable
            id="mounting"
            title="Outdoor unit position"
            description="Charged per outdoor unit."
            columns={['Option', 'Extra per system']}
            rows={keysOf(d.outdoorMounting).map((k) => ({
              key: k,
              cells: [
                label(['outdoorMounting', k, 'label']),
                range(['outdoorMounting', k, 'perSystem'], d.outdoorMounting[k].label),
              ],
            }))}
          />
          <OptionTable
            id="access"
            title="Floor level"
            description="Access and carrying, charged once per job."
            columns={['Option', 'Extra per job']}
            rows={keysOf(d.floorLevel).map((k) => ({
              key: k,
              cells: [label(['floorLevel', k, 'label']), range(['floorLevel', k, 'perJob'], d.floorLevel[k].label)],
            }))}
          />
          <OptionTable
            id="electrics"
            title="Electrical supply"
            description="Charged per outdoor unit."
            columns={['Option', 'Extra per system']}
            rows={keysOf(d.electrics).map((k) => ({
              key: k,
              cells: [label(['electrics', k, 'label']), range(['electrics', k, 'perSystem'], d.electrics[k].label)],
            }))}
          />
          <OptionTable
            id="addons"
            title="Add-ons"
            description="Optional extras. “Per year” add-ons are shown separately as a yearly cost."
            columns={['Add-on', 'Hint', 'Charged', 'Price']}
            rows={keysOf(d.addOns).map((k) => ({
              key: k,
              cells: [
                label(['addOns', k, 'label']),
                <Input
                  key="h"
                  value={d.addOns[k].hint}
                  onChange={(ev) => set(['addOns', k, 'hint'], ev.target.value)}
                  className="min-w-44"
                />,
                <NativeSelect
                  key="u"
                  value={d.addOns[k].unit}
                  onChange={(ev) => set(['addOns', k, 'unit'], ev.target.value)}
                  aria-label="Charged"
                >
                  <option value="perIndoorUnit">Per indoor unit</option>
                  <option value="perSystem">Per system</option>
                  <option value="perJob">Once per job</option>
                  <option value="annual">Per unit, per year</option>
                </NativeSelect>,
                range(['addOns', k, 'price'], d.addOns[k].label),
              ],
            }))}
          />
          <OptionTable
            id="rooms"
            title="Room types"
            description="Rooms that gain more heat need bigger units. 1.25 = 25% more cooling."
            columns={['Room', 'Cooling factor']}
            rows={keysOf(d.roomTypes).map((k) => ({
              key: k,
              cells: [
                label(['roomTypes', k, 'label']),
                mult(['roomTypes', k, 'loadMultiplier'], `${d.roomTypes[k].label} factor`),
              ],
            }))}
          />
          <Section
            id="cooling"
            title="Sizing rules"
            description="How room size turns into a unit size. A rule of thumb, not a heat-load survey."
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField
                label="Heat gain per m³"
                suffix="W"
                value={d.cooling.wattsPerCubicMetre}
                onChange={(v) => set(['cooling', 'wattsPerCubicMetre'], v)}
                error={e(['cooling', 'wattsPerCubicMetre'])}
              />
              <NumberField
                label="Extra per person"
                suffix="W"
                value={d.cooling.wattsPerPerson}
                onChange={(v) => set(['cooling', 'wattsPerPerson'], v)}
                error={e(['cooling', 'wattsPerPerson'])}
              />
              <NumberField
                label="People included in the base figure"
                value={d.cooling.occupantsIncluded}
                onChange={(v) => set(['cooling', 'occupantsIncluded'], v)}
                error={e(['cooling', 'occupantsIncluded'])}
              />
              <NumberField
                label="Safety margin"
                step={0.05}
                value={d.cooling.safetyMargin}
                onChange={(v) => set(['cooling', 'safetyMargin'], v)}
                error={e(['cooling', 'safetyMargin'])}
                hint="1.1 = +10%."
              />
            </div>
            {(['insulation', 'sunExposure'] as const).map((g) => (
              <div key={g} className="grid gap-2">
                <span className="text-[13px] font-medium">{g === 'insulation' ? 'Insulation' : 'Sun exposure'}</span>
                <div className="grid gap-2">
                  {keysOf(d.cooling[g]).map((k) => {
                    const o = (d.cooling[g] as Record<string, { label: string; hint: string; multiplier: number }>)[k]!;
                    return (
                      <div key={k} className="grid gap-2 sm:grid-cols-[1fr_1.6fr_auto]">
                        {label(['cooling', g, k, 'label'])}
                        <Input
                          aria-label="Hint"
                          value={o.hint}
                          onChange={(ev) => set(['cooling', g, k, 'hint'], ev.target.value)}
                        />
                        {mult(['cooling', g, k, 'multiplier'], `${o.label} factor`)}
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </Section>
        </fieldset>
      </div>
      <SaveBar
        dirty={dirty}
        canSave={canEdit}
        saving={save.isPending}
        errorCount={Object.keys(errors).length}
        onSave={() => save.mutate()}
        onReset={() => setD(structuredClone(original!))}
      />
    </>
  );
}
