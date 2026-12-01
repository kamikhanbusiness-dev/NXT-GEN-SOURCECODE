/**
 * “Where should this go?” Pick a destination instead of typing a path: a page on the website, a
 * specific service or area, call / email / WhatsApp, an online payment page, or any web address.
 * Stores the same href the website already understands (/contact, {phoneHref}, mailto:, https://…).
 */
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { NativeSelect } from '@/components/ui/native-select';
import { Input } from '@/components/ui/input';
import { raw } from '@/components/resource/ResourcePage';
import { cn } from '@/lib/utils';

const PAGES = [
  { href: '/', label: 'Home page' },
  { href: '/get-a-quote', label: 'Get a quote (instant price)' },
  { href: '/contact', label: 'Contact page' },
  { href: '/services', label: 'All services' },
  { href: '/areas', label: 'Areas we cover' },
  { href: '/about', label: 'About us' },
  { href: '/blog', label: 'Advice & guides' },
];

type Slugged = { slug: string; name: string };

function useSiteTargets() {
  return useQuery({
    queryKey: ['link-targets'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const list = async (path: string) => {
        try {
          const r = (await raw('GET', path, undefined, { pageSize: 100 })) as { items: Slugged[] } | Slugged[];
          return (Array.isArray(r) ? r : r.items).filter((x) => x.slug);
        } catch {
          return [];
        }
      };
      const [services, areas] = await Promise.all([list('/admin/v1/services'), list('/admin/v1/service-areas')]);
      return { services, areas };
    },
  });
}

type Kind = 'page' | 'call' | 'email' | 'whatsapp' | 'payment' | 'web';

function classify(href: string, contact: { email?: string; whatsapp?: string }): { kind: Kind; value: string } {
  if (!href) return { kind: 'page', value: '' };
  if (href === '{phoneHref}' || href.startsWith('tel:')) return { kind: 'call', value: href };
  if (href.startsWith('mailto:')) return { kind: 'email', value: href };
  if (contact.whatsapp && href === contact.whatsapp) return { kind: 'whatsapp', value: href };
  if (/^https?:\/\//.test(href)) return { kind: 'web', value: href };
  return { kind: 'page', value: href };
}

export function LinkPicker({
  value,
  onChange,
  label,
  error,
  contact,
  allowPayment,
  id,
}: {
  value: string;
  onChange: (href: string) => void;
  label: string;
  error?: string;
  /** Business email / WhatsApp from Site settings, used for those options */
  contact: { email?: string; whatsapp?: string };
  /** Offer “Online payment page” (a Stripe / PayPal / SumUp link) */
  allowPayment?: boolean;
  id?: string;
}) {
  const autoId = React.useId();
  const fid = id ?? autoId;
  const targets = useSiteTargets();
  const initial = classify(value, contact);
  const [kind, setKind] = React.useState<Kind>(initial.kind === 'web' && allowPayment ? 'payment' : initial.kind);
  React.useEffect(() => {
    const c = classify(value, contact);
    if (c.kind !== 'web') setKind(c.kind);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps

  const pageValue = kind === 'page' ? value : '';
  const knownPage =
    PAGES.some((p) => p.href === pageValue) ||
    targets.data?.services.some((s) => `/services/${s.slug}` === pageValue) ||
    targets.data?.areas.some((a) => `/areas/${a.slug}` === pageValue);
  const urlInvalid = (kind === 'web' || kind === 'payment') && !!value && !/^https:\/\/[^\s.]+\.[^\s]+$/.test(value);

  return (
    <div className="grid content-start gap-1.5">
      <label htmlFor={fid} className="text-[13px] font-medium">
        {label}
      </label>
      <NativeSelect
        id={fid}
        aria-invalid={!!error}
        value={kind === 'page' ? pageValue || '' : `@${kind}`}
        onChange={(e) => {
          const v = e.target.value;
          if (v === '@call') return (setKind('call'), onChange('{phoneHref}'));
          if (v === '@email')
            return (setKind('email'), onChange(contact.email ? `mailto:${contact.email}` : 'mailto:'));
          if (v === '@whatsapp') return (setKind('whatsapp'), onChange(contact.whatsapp ?? ''));
          if (v === '@payment' || v === '@web') {
            setKind(v.slice(1) as Kind);
            return onChange(/^https?:\/\//.test(value) ? value : '');
          }
          setKind('page');
          onChange(v);
        }}
      >
        <option value="">Choose where it goes…</option>
        {PAGES.map((p) => (
          <option key={p.href} value={p.href}>
            {p.label}
          </option>
        ))}
        {targets.data?.services.map((s) => (
          <option key={`s-${s.slug}`} value={`/services/${s.slug}`}>
            Service: {s.name}
          </option>
        ))}
        {targets.data?.areas.map((a) => (
          <option key={`a-${a.slug}`} value={`/areas/${a.slug}`}>
            Area: {a.name}
          </option>
        ))}
        {pageValue && !knownPage && <option value={pageValue}>Current: {pageValue}</option>}
        <option value="@call">📞 Call us (your phone number)</option>
        <option value="@email">✉️ Email us{contact.email ? ` (${contact.email})` : ''}</option>
        {contact.whatsapp && <option value="@whatsapp">💬 WhatsApp</option>}
        {allowPayment && <option value="@payment">💳 Online payment page (Stripe, PayPal, SumUp…)</option>}
        <option value="@web">🌐 Another website</option>
      </NativeSelect>
      {(kind === 'web' || kind === 'payment') && (
        <div className="relative">
          <ExternalLink className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={value}
            onChange={(e) => onChange(e.target.value.trim())}
            placeholder={kind === 'payment' ? 'Paste your payment link, e.g. https://buy.stripe.com/…' : 'https://…'}
            aria-label={kind === 'payment' ? 'Payment page link' : 'Web address'}
            aria-invalid={urlInvalid}
            className={cn('pl-8 font-mono text-[12.5px]')}
          />
        </div>
      )}
      {urlInvalid ? (
        <p className="text-xs text-destructive">Paste a full secure link starting with https://</p>
      ) : error ? (
        <p className="text-xs text-destructive">{error}</p>
      ) : kind === 'payment' ? (
        <p className="text-xs text-muted-foreground">
          Opens in a new tab. You can switch payment provider later by pasting a new link here.
        </p>
      ) : kind === 'email' && !contact.email ? (
        <p className="text-xs text-warning">Add your email address under Contact first.</p>
      ) : null}
    </div>
  );
}
