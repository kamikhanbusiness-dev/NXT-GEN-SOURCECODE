import {
  ATTRIBUTION_CHANNEL_LABELS,
  ATTRIBUTION_CHANNELS,
  attributionSummary,
  type AttributionChannel,
} from '@nxtgen/shared-types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { dateTime } from '@/lib/utils';

type Attr = Record<string, unknown> | null | undefined;

/** Options for the "Came from" filter on the Leads and Quotations lists. */
export const CHANNEL_OPTIONS = ATTRIBUTION_CHANNELS.map((c: AttributionChannel) => ({
  value: c,
  label: ATTRIBUTION_CHANNEL_LABELS[c],
}));

const str = (a: Attr, k: string) => (a && typeof a[k] === 'string' ? (a[k] as string) : '');
const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

/** List cell: the channel, and the first page the visitor landed on. */
export function ChannelCell({ attribution, manual }: { attribution: Attr; manual?: boolean }) {
  if (manual) return <span className="text-muted-foreground">Added by hand</span>;
  const s = attributionSummary(attribution);
  return (
    <div className="min-w-0">
      <p className={s.channel === 'unknown' ? 'text-muted-foreground' : undefined}>{s.label}</p>
      {s.landing && <p className="truncate font-mono text-[11px] text-muted-foreground">{s.landing}</p>}
    </div>
  );
}

/** Detail page card: everything we know about how this enquiry started. */
export function AttributionCard({ attribution }: { attribution: Attr }) {
  const s = attributionSummary(attribution);
  const campaign = [str(attribution, 'utm_source'), str(attribution, 'utm_medium'), str(attribution, 'utm_campaign')]
    .filter(Boolean)
    .join(' / ');
  const rows: [string, string][] = [
    ['First page seen', s.landing ?? ''],
    ['Sent from', str(attribution, 'referrer') ? hostOf(str(attribution, 'referrer')) : ''],
    ['Campaign', campaign],
    ['Search term', str(attribution, 'utm_term')],
    [
      'Ad click',
      str(attribution, 'gclid') || str(attribution, 'gbraid') || str(attribution, 'wbraid') ? 'Google Ads' : '',
    ],
    ['Form page', str(attribution, 'form_path')],
    ['Visit started', str(attribution, 'first_seen_at') ? dateTime(str(attribution, 'first_seen_at')) : ''],
  ];
  return (
    <Card>
      <CardHeader>
        <CardTitle>Came from</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-3 text-sm">
        <p className="text-base font-medium">{s.label}</p>
        {s.channel === 'unknown' && (
          <p className="text-xs text-muted-foreground">Sent before the website recorded where enquiries come from.</p>
        )}
        <dl className="grid gap-2">
          {rows
            .filter(([, v]) => v)
            .map(([k, v]) => (
              <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-2">
                <dt className="text-muted-foreground">{k}</dt>
                <dd className="min-w-0 break-words">{v}</dd>
              </div>
            ))}
        </dl>
      </CardContent>
    </Card>
  );
}
