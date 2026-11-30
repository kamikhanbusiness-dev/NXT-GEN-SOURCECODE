/** Where a quotation came from, and how to show its estimate. */
import { ClipboardList, Globe, Mail, PenLine, Phone, Store, Users } from 'lucide-react';
import { QUOTATION_CHANNELS, type QuotationChannel } from '@nxtgen/shared-types';
import { Badge } from '@/components/ui/badge';
import { money } from '@/lib/utils';

export const CHANNELS: Record<
  QuotationChannel,
  { label: string; icon: React.ElementType; tone: 'info' | 'neutral' | 'success' }
> = {
  website_quote: { label: 'Website quote', icon: Globe, tone: 'info' },
  quote_form: { label: 'Quote form', icon: ClipboardList, tone: 'neutral' },
  phone: { label: 'Phone', icon: Phone, tone: 'neutral' },
  email: { label: 'Email', icon: Mail, tone: 'neutral' },
  referral: { label: 'Referral', icon: Users, tone: 'success' },
  walk_in: { label: 'Walk-in', icon: Store, tone: 'neutral' },
  other: { label: 'Other', icon: PenLine, tone: 'neutral' },
};
export const CHANNEL_OPTIONS = QUOTATION_CHANNELS.map((c) => ({ value: c, label: CHANNELS[c].label }));

export function ChannelBadge({ channel }: { channel?: string | null }) {
  const c = CHANNELS[(channel ?? 'quote_form') as QuotationChannel] ?? CHANNELS.other;
  return (
    <Badge tone={c.tone}>
      <c.icon />
      {c.label}
    </Badge>
  );
}

type WithEstimate = { totalMinor: number; currency: string; answers?: unknown };
/** Website quotes are a range (£1,600 – £1,900); other quotations a single total. */
export function estimateText(q: WithEstimate): string {
  const est = (q.answers as { estimate?: { installMin?: number; installMax?: number } } | undefined)?.estimate;
  if (est?.installMin !== undefined && est.installMax !== undefined && est.installMax !== est.installMin)
    return `${money(est.installMin * 100, q.currency)} – ${money(est.installMax * 100, q.currency)}`;
  return q.totalMinor ? money(q.totalMinor, q.currency) : '—';
}
