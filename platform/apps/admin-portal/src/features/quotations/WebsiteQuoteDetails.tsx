/** What the visitor entered in the website's instant quote, with the labels from the current settings. */
import { useQuery } from '@tanstack/react-query';
import { Gauge, Home, Ruler, Sparkles, Wrench } from 'lucide-react';
import type { QuoteEstimator } from '@nxtgen/shared-types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { raw } from '@/components/resource/ResourcePage';
import { money, titleCase } from '@/lib/utils';

type Room = {
  name?: string;
  type: string;
  length: number;
  width: number;
  ceilingHeight?: number;
  insulation: string;
  sun: string;
  occupants: number;
};
type Answers = {
  property?: { type: string; building: string; size: string };
  unit?: 'm' | 'ft';
  rooms?: Room[];
  options?: Record<string, string | string[]>;
  callbackTime?: string;
  estimate?: {
    installMin: number;
    installMax: number;
    annualMin: number | null;
    annualMax: number | null;
    totalKw: number;
    indoorUnits: number;
    systems: number;
    notes?: string[];
    pricesIncludeVat?: boolean;
  };
};

export function WebsiteQuoteDetails({
  answers,
  currency,
  notes,
}: {
  answers: unknown;
  currency: string;
  notes?: string;
}) {
  const a = (answers ?? {}) as Answers;
  const cfg = useQuery({
    queryKey: ['quote-estimator'],
    queryFn: () => raw('GET', '/admin/v1/quote-estimator') as Promise<{ data: QuoteEstimator }>,
    staleTime: 5 * 60_000,
  });
  const P = cfg.data?.data as (QuoteEstimator & Record<string, Record<string, { label: string }>>) | undefined;
  const label = (group: string, key: string) => P?.[group]?.[key]?.label ?? titleCase(key);
  const roomType = (k: string) => P?.roomTypes?.[k as keyof QuoteEstimator['roomTypes']]?.label ?? titleCase(k);
  const e = a.estimate;
  const gbp = (n: number | null | undefined) => (n == null ? '—' : money(n * 100, currency));
  const o = a.options ?? {};
  const optionRows: [string, string][] = [
    ['System', label('unitTypes', String(o.unitType ?? ''))],
    ['Installation', label('installType', String(o.installType ?? ''))],
    ['Pipe run', label('pipework', String(o.pipework ?? ''))],
    ['Outdoor unit', label('outdoorMounting', String(o.outdoorMounting ?? ''))],
    ['Floor', label('floorLevel', String(o.floorLevel ?? ''))],
    ['Electrics', label('electrics', String(o.electrics ?? ''))],
  ];
  const addOns = ((o.addOns as string[] | undefined) ?? []).map((k) => label('addOns', k));

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Website quote</CardTitle>
        <Badge tone="info">Instant quote</Badge>
      </CardHeader>
      <CardContent className="grid gap-5">
        {e && (
          <div className="grid gap-3 rounded-xl border bg-secondary/40 p-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <p className="text-xs text-muted-foreground">Estimate shown to the customer</p>
              <p className="text-xl font-semibold tabular-nums">
                {gbp(e.installMin)} – {gbp(e.installMax)}
              </p>
              <p className="text-xs text-muted-foreground">
                {e.pricesIncludeVat === false ? 'Plus VAT' : 'Including VAT'}
                {e.annualMin != null && ` · maintenance ${gbp(e.annualMin)} – ${gbp(e.annualMax)} a year`}
              </p>
            </div>
            <div>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Gauge className="size-3.5" /> Cooling load
              </p>
              <p className="font-semibold tabular-nums">{e.totalKw} kW</p>
            </div>
            <div>
              <p className="flex items-center gap-1 text-xs text-muted-foreground">
                <Wrench className="size-3.5" /> Units
              </p>
              <p className="font-semibold tabular-nums">
                {e.indoorUnits} indoor · {e.systems} outdoor
              </p>
            </div>
            {!!e.notes?.length && <p className="text-xs text-muted-foreground sm:col-span-4">{e.notes.join(' ')}</p>}
          </div>
        )}

        {a.property && (
          <div className="flex flex-wrap items-center gap-2 text-sm">
            <Home className="size-4 text-muted-foreground" />
            <span className="font-medium">{a.property.type === 'commercial' ? 'Business' : 'Home'}</span>
            <span className="text-muted-foreground">·</span>
            <span>{a.property.building}</span>
            <span className="text-muted-foreground">·</span>
            <span>{a.property.size}</span>
            {a.callbackTime && <Badge className="ml-auto">Call: {a.callbackTime}</Badge>}
          </div>
        )}

        {!!a.rooms?.length && (
          <div>
            <p className="mb-2 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
              <Ruler className="size-3.5" /> Rooms ({a.unit ?? 'm'})
            </p>
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full text-[13px]">
                <thead className="bg-muted/40 text-xs text-muted-foreground">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Room</th>
                    <th className="px-3 py-2 text-left font-medium">Size</th>
                    <th className="px-3 py-2 text-left font-medium">Insulation</th>
                    <th className="px-3 py-2 text-left font-medium">Sun</th>
                    <th className="px-3 py-2 text-left font-medium">People</th>
                  </tr>
                </thead>
                <tbody>
                  {a.rooms.map((r, i) => (
                    <tr key={i} className="border-t">
                      <td className="px-3 py-2">
                        <span className="font-medium">{r.name || roomType(r.type)}</span>
                        {r.name && <span className="block text-xs text-muted-foreground">{roomType(r.type)}</span>}
                      </td>
                      <td className="px-3 py-2 tabular-nums">
                        {r.length} × {r.width}
                        {r.ceilingHeight ? ` · h ${r.ceilingHeight}` : ''}
                      </td>
                      <td className="px-3 py-2">
                        {P?.cooling?.insulation?.[r.insulation as 'good']?.label ?? titleCase(r.insulation)}
                      </td>
                      <td className="px-3 py-2">
                        {P?.cooling?.sunExposure?.[r.sun as 'low']?.label ?? titleCase(r.sun)}
                      </td>
                      <td className="px-3 py-2 tabular-nums">{r.occupants}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
          {optionRows.map(([k, v]) => (
            <div key={k} className="flex justify-between gap-3 border-b border-dashed pb-1.5 text-[13px]">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="text-right font-medium">{v || '—'}</dd>
            </div>
          ))}
        </dl>
        {notes && <blockquote className="border-l-2 pl-3 text-sm italic text-muted-foreground">{notes}</blockquote>}
        {addOns.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-[13px]">
            <Sparkles className="size-4 text-muted-foreground" />
            {addOns.map((x) => (
              <Badge key={x} tone="info">
                {x}
              </Badge>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
