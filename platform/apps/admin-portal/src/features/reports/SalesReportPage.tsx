import * as React from 'react';
import { Link, useSearchParams } from 'react-router';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { AlertCircle } from 'lucide-react';
import { ATTRIBUTION_CHANNEL_LABELS, businessToday, formatMoney, type AttributionChannel } from '@nxtgen/shared-types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { call, client, type Schemas } from '@/lib/api';

type Report = Schemas['SalesReportResponse'];
type Funnel = Schemas['SalesFunnelResponse'];

const shift = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

const PRESETS = {
  '30': 'Last 30 days',
  '90': 'Last 90 days',
  '365': 'Last 12 months',
  year: 'This year',
  custom: 'Custom dates',
} as const;
type Preset = keyof typeof PRESETS;

function rangeFor(preset: Preset, today: string, custom: { from?: string; to?: string }) {
  if (preset === 'custom') return { from: custom.from || shift(today, -89), to: custom.to || today };
  if (preset === 'year') return { from: `${today.slice(0, 4)}-01-01`, to: today };
  return { from: shift(today, -(Number(preset) - 1)), to: today };
}

export const channelLabel = (c: string) =>
  c === 'manual' ? 'Added by staff (phone, walk-in…)' : (ATTRIBUTION_CHANNEL_LABELS[c as AttributionChannel] ?? c);

/** Won ÷ decided (won + lost). Null until something has been decided. */
const winRate = (f: Funnel) => (f.won + f.lost ? Math.round((f.won / (f.won + f.lost)) * 100) : null);

export function SalesReportPage() {
  const [params, setParams] = useSearchParams();
  const today = businessToday();
  const preset = (params.get('period') as Preset) in PRESETS ? (params.get('period') as Preset) : '90';
  const range = rangeFor(preset, today, { from: params.get('from') ?? '', to: params.get('to') ?? '' });
  const report = useQuery({
    queryKey: ['sales-report', range],
    queryFn: () => call(() => client.GET('/admin/v1/sales/report', { params: { query: range } })) as Promise<Report>,
    placeholderData: keepPreviousData,
  });
  const set = (patch: Record<string, string>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        return next;
      },
      { replace: true },
    );
  const r = report.data;

  return (
    <>
      <PageHeader
        title="Sales report"
        description="Which channels and areas turn enquiries into visits and paid work. Counted by the date each enquiry came in."
      />
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <NativeSelect
          aria-label="Period"
          className="h-9 w-auto min-w-40"
          value={preset}
          onChange={(e) =>
            set(
              e.target.value === 'custom'
                ? { period: 'custom', from: range.from, to: range.to }
                : { period: e.target.value === '90' ? '' : e.target.value, from: '', to: '' },
            )
          }
        >
          {(Object.keys(PRESETS) as Preset[]).map((p) => (
            <option key={p} value={p}>
              {PRESETS[p]}
            </option>
          ))}
        </NativeSelect>
        {preset === 'custom' && (
          <>
            <Input
              aria-label="From"
              type="date"
              className="h-9 w-auto"
              max={range.to}
              value={range.from}
              onChange={(e) => set({ from: e.target.value })}
            />
            <span className="pb-2 text-sm text-muted-foreground">to</span>
            <Input
              aria-label="To"
              type="date"
              className="h-9 w-auto"
              min={range.from}
              max={today}
              value={range.to}
              onChange={(e) => set({ to: e.target.value })}
            />
          </>
        )}
      </div>

      {report.error ? (
        <Card>
          <ErrorState error={report.error} onRetry={() => report.refetch()} />
        </Card>
      ) : (
        <div className="grid gap-6">
          <Totals totals={r?.totals} />
          {r && r.totals.unrecorded > 0 && (
            <p className="flex items-center gap-2 rounded-lg border border-warning/25 bg-warning/8 px-3 py-2 text-sm">
              <AlertCircle className="size-4 shrink-0 text-warning" />
              <span>
                {r.totals.unrecorded} done {r.totals.unrecorded === 1 ? 'visit has' : 'visits have'} no outcome yet, so
                the figures below are incomplete.{' '}
                <Link className="font-medium text-primary hover:underline" to="/visits?tab=done&outcome=none">
                  Record them
                </Link>
              </span>
            </p>
          )}
          <FunnelTable
            title="By where they came from"
            first="Came from"
            rows={r?.byChannel.map((c) => ({ key: c.channel, label: channelLabel(c.channel), ...c }))}
            note="From the first page each visitor landed on: Google Maps listing means the Google Business Profile link. Phone calls are only counted when they are added as a lead."
          />
          <FunnelTable
            title="By postcode district"
            first="District"
            rows={r?.byDistrict.map((d) => ({
              key: d.district,
              label: d.district === 'unknown' ? 'No postcode' : d.district,
              sub: d.areas.join(', '),
              ...d,
            }))}
            note="From the postcode the customer gave. Some districts are covered by more than one area page."
          />
        </div>
      )}
    </>
  );
}

function Totals({ totals }: { totals?: Funnel }) {
  const rate = totals ? winRate(totals) : null;
  const items: [string, string | undefined, string?][] = [
    ['Enquiries', totals && String(totals.enquiries), 'Quotations and leads'],
    [
      'Visits booked',
      totals && String(totals.visits),
      totals && totals.enquiries ? `${Math.round((totals.visits / totals.enquiries) * 100)}% of enquiries` : undefined,
    ],
    ['Jobs won', totals && String(totals.won), totals ? `${totals.lost} lost · ${totals.waiting} waiting` : undefined],
    ['Win rate', totals && (rate === null ? '—' : `${rate}%`), 'Won out of won + lost'],
    ['Value won', totals && formatMoney(totals.wonValuePence), 'Agreed prices'],
  ];
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {items.map(([label, value, sub]) => (
        <Card key={label}>
          <CardContent className="p-4">
            <p className="text-[12px] font-medium text-muted-foreground">{label}</p>
            {value === undefined ? (
              <Skeleton className="mt-2 h-7 w-16" />
            ) : (
              <p className="mt-1.5 text-[24px] leading-none font-semibold tracking-[-0.03em] tabular-nums">{value}</p>
            )}
            {sub && <p className="mt-1.5 text-[11.5px] text-muted-foreground">{sub}</p>}
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

function FunnelTable({
  title,
  first,
  rows,
  note,
}: {
  title: string;
  first: string;
  rows?: (Funnel & { key: string; label: string; sub?: string })[];
  note: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <p className="text-xs text-muted-foreground">{note}</p>
      </CardHeader>
      <CardContent className="overflow-x-auto p-0">
        {!rows ? (
          <div className="grid gap-2 p-4">
            <Skeleton className="h-6" />
            <Skeleton className="h-6" />
          </div>
        ) : rows.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">No enquiries in this period.</p>
        ) : (
          <Table>
            <caption className="sr-only">{title}</caption>
            <THead>
              <TR>
                <TH scope="col">{first}</TH>
                <TH scope="col" className="text-right">
                  Enquiries
                </TH>
                <TH scope="col" className="text-right">
                  Visits
                </TH>
                <TH scope="col" className="text-right">
                  Won
                </TH>
                <TH scope="col" className="text-right">
                  Lost
                </TH>
                <TH scope="col" className="text-right">
                  Win rate
                </TH>
                <TH scope="col" className="text-right">
                  Value won
                </TH>
              </TR>
            </THead>
            <TBody>
              {rows.map((row) => {
                const rate = winRate(row);
                return (
                  <TR key={row.key}>
                    <TH scope="row" className="font-normal">
                      <p className="font-medium">{row.label}</p>
                      {row.sub && <p className="text-xs text-muted-foreground">{row.sub}</p>}
                    </TH>
                    <TD className="text-right tabular-nums">{row.enquiries}</TD>
                    <TD className="text-right tabular-nums">{row.visits}</TD>
                    <TD className="text-right tabular-nums">{row.won}</TD>
                    <TD className="text-right tabular-nums">{row.lost}</TD>
                    <TD className="text-right tabular-nums">{rate === null ? '—' : `${rate}%`}</TD>
                    <TD className="text-right font-medium tabular-nums">{formatMoney(row.wonValuePence)}</TD>
                  </TR>
                );
              })}
            </TBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
}
