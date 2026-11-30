/**
 * Live preview for Site settings: how each tab's values appear on the website, drawn with the
 * website's own colours and type (navy, sky blue, signature red, Montserrat). Updates as you type;
 * nothing is saved until you press Save.
 */
import * as React from 'react';
import { Check, Clock, Mail, MapPin, MessageCircle, Phone, Search, Star } from 'lucide-react';
import type { SiteSettings } from '@nxtgen/shared-types';
import { cn } from '@/lib/utils';
import { ICONS } from '@/components/cms/IconPicker';

const C = {
  navy: '#1c2033',
  navyDeep: '#0b0f1c',
  brand: '#4aa1d8',
  brandDark: '#1f75b3',
  red: '#c8363a',
  mist: '#eef1f5',
  ice: '#e2eff8',
  ink: '#1c2033',
};
const display = { fontFamily: "'Montserrat', 'Inter', sans-serif" };
const siteHost = (import.meta.env.VITE_LANDING_URL ?? 'https://nxtgenairconltd.com')
  .replace(/^https?:\/\//, '')
  .replace(/\/$/, '');

/** "08:00" → "8:00am" (same as the website). */
const fmtTime = (t?: string) => {
  if (!t) return '';
  const [h, m] = t.split(':').map(Number) as [number, number];
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')}${h >= 12 ? 'pm' : 'am'}`;
};
const hoursLines = (s: SiteSettings) =>
  s.hours.map(
    (h) => `${h.label}: ${h.note || (h.opens && h.closes ? `${fmtTime(h.opens)} – ${fmtTime(h.closes)}` : 'Closed')}`,
  );

function Emphasis({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*[^*]+\*)/g).map((p, i) =>
        p.startsWith('*') && p.endsWith('*') && p.length > 2 ? (
          <span key={i} style={{ color: C.red }}>
            {p.slice(1, -1)}
          </span>
        ) : (
          <React.Fragment key={i}>{p}</React.Fragment>
        ),
      )}
    </>
  );
}

function Logo({ s, light, mark }: { s: SiteSettings; light?: boolean; mark?: boolean }) {
  if (s.identity.logoUrl && !mark)
    return <img src={s.identity.logoUrl} alt="" className="h-7 max-w-32 object-contain" />;
  return (
    <span className="flex items-center gap-1.5">
      <svg viewBox="0 0 24 24" className="size-6" aria-hidden>
        <path d="M4 4l16 16M20 4L4 20" stroke={C.red} strokeWidth="4" strokeLinecap="round" />
        <path d="M20 4L4 20" stroke={C.brand} strokeWidth="4" strokeLinecap="round" />
      </svg>
      {!mark && (
        <span className="leading-none whitespace-nowrap">
          <span
            className="block text-[13px] font-extrabold tracking-tight"
            style={{ ...display, color: light ? '#fff' : C.navy }}
          >
            {s.identity.shortName || 'NXTGEN'}
          </span>
          <span
            className="block text-[6.5px] font-bold tracking-[0.18em] uppercase"
            style={{ color: light ? '#cbd5e1' : '#64748b' }}
          >
            Air conditioning
          </span>
        </span>
      )}
    </span>
  );
}

// ---------------------------------------------------------------- website fragments
function Announcement({ s }: { s: SiteSettings }) {
  if (!s.announcement.enabled || !s.announcement.text) return null;
  return (
    <div className="px-3 py-1.5 text-center text-[11px] font-semibold text-white" style={{ background: C.red }}>
      {s.announcement.text}
      {s.announcement.href && <span className="ml-1 underline">→</span>}
    </div>
  );
}

function Header({ s }: { s: SiteSettings }) {
  return (
    <div className="px-3 pt-2" style={{ background: C.ice }}>
      <div className="mb-1 flex justify-end">
        <span
          className="rounded-b-md px-2 py-0.5 text-[8px] font-semibold uppercase text-white"
          style={{ background: C.red }}
        >
          Reviews · Get a quote · Contact us
        </span>
      </div>
      <div className="flex items-center gap-2">
        <span className="rounded-full bg-white px-3 py-1.5 shadow-sm">
          <Logo s={s} />
        </span>
        <div
          className="flex flex-1 items-center justify-between gap-2 rounded-full px-3 py-1.5 text-white"
          style={{ background: C.navy }}
        >
          <span className="hidden gap-2 text-[8px] font-semibold whitespace-nowrap uppercase opacity-80 sm:flex">
            <span>About</span>
            <span>Air con</span>
            <span>Servicing</span>
          </span>
          <span className="ml-auto flex items-center gap-1.5">
            <Phone className="size-3" style={{ color: C.brand }} />
            <span className="leading-tight">
              <span className="block text-[7px] opacity-70">Call Us Today</span>
              <span className="block text-[10px] font-bold whitespace-nowrap">{s.contact.phone || '—'}</span>
            </span>
          </span>
        </div>
      </div>
      <div className="h-3" />
    </div>
  );
}

function HeroRating({ s }: { s: SiteSettings }) {
  const t = s.trust;
  const show = t.showRating && t.ratingValue && t.ratingCount;
  return (
    <div className="px-4 py-5 text-center" style={{ background: C.ice }}>
      <p className="text-[15px] leading-tight font-extrabold" style={{ ...display, color: C.navy }}>
        Trusted Air Conditioning Specialists
      </p>
      <div
        className="mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[10px] font-medium"
        style={{ color: C.navy }}
      >
        {show ? (
          <span className="flex items-center gap-1">
            <span className="flex">
              {Array.from({ length: 5 }).map((_, i) => (
                <Star key={i} className="size-3 fill-[#fbbf24] text-[#fbbf24]" />
              ))}
            </span>
            {t.ratingValue}/5 from {t.ratingCount} {t.ratingSource || 'Google'} reviews
          </span>
        ) : (
          <span className="rounded bg-white/70 px-1.5 py-0.5 text-[9px] text-slate-500">Star rating hidden</span>
        )}
        {t.accreditations[0] && <span>🛡 {t.accreditations[0]}</span>}
      </div>
      {t.accreditations.length > 0 && (
        <div className="mt-3 flex flex-wrap justify-center gap-1">
          {t.accreditations.map((a) => (
            <span
              key={a}
              className="rounded-full bg-white px-2 py-0.5 text-[8.5px] font-semibold shadow-sm"
              style={{ color: C.brandDark }}
            >
              {a}
            </span>
          ))}
        </div>
      )}
      {t.foundedYear && (
        <p className="mt-2 text-[9px] text-slate-500">
          Statistics strip: “{new Date().getFullYear() - t.foundedYear}+ years’ experience”
        </p>
      )}
    </div>
  );
}

function ContactCard({ s }: { s: SiteSettings }) {
  const a = s.contact.address;
  const addr = [s.contact.hideStreet ? '' : a.street, a.locality, a.region, a.postcode].filter(Boolean);
  return (
    <div className="space-y-3 p-3" style={{ background: C.navyDeep }}>
      <div className="rounded-xl p-3 text-white" style={{ background: C.red }}>
        <p className="mb-2 text-[13px] font-bold" style={display}>
          Get in touch
        </p>
        <ul className="space-y-1.5 text-[10px]">
          <li className="flex items-center gap-2">
            <span className="grid size-5 place-items-center rounded-full bg-white">
              <Phone className="size-2.5" style={{ color: C.red }} />
            </span>
            {s.contact.phone || '—'}
          </li>
          <li className="flex items-center gap-2">
            <span className="grid size-5 place-items-center rounded-full bg-white">
              <Mail className="size-2.5" style={{ color: C.red }} />
            </span>
            {s.contact.email || '—'}
          </li>
          {s.hours.length > 0 && (
            <li className="flex items-start gap-2">
              <span className="grid size-5 shrink-0 place-items-center rounded-full bg-white">
                <Clock className="size-2.5" style={{ color: C.red }} />
              </span>
              <span className="space-y-0.5">
                {hoursLines(s).map((l) => (
                  <span key={l} className="block">
                    {l}
                  </span>
                ))}
              </span>
            </li>
          )}
        </ul>
      </div>
      <div className="text-white">
        <p className="text-[11px] font-bold" style={display}>
          Address
        </p>
        <p className="mt-1 text-[9.5px] leading-relaxed opacity-85">
          {addr.map((l) => (
            <span key={l} className="block">
              {l}
            </span>
          ))}
        </p>
        {s.contact.hideStreet && <p className="mt-1 text-[8.5px] opacity-60">Street hidden (only the town is shown)</p>}
        {s.contact.whatsapp && (
          <p className="mt-2 flex items-center gap-1 text-[9.5px]">
            <MessageCircle className="size-3" style={{ color: '#25d366' }} /> WhatsApp link shown
          </p>
        )}
      </div>
    </div>
  );
}

/** Short marks for each network (the website draws the real icons). */
const SOCIAL: Record<string, string> = {
  facebook: 'f',
  instagram: 'IG',
  linkedin: 'in',
  youtube: '▶',
  google: 'G',
  tiktok: '♪',
};
const PAY: Record<string, [string, string, string]> = {
  visa: ['VISA', '#1a1f71', '#fff'],
  mastercard: ['Mastercard', '#fff', '#eb001b'],
  amex: ['AMEX', '#2e77bc', '#fff'],
  paypal: ['PayPal', '#fff', '#003087'],
  applepay: ['Apple Pay', '#000', '#fff'],
  googlepay: ['Google Pay', '#fff', '#3c4043'],
  finance: ['Finance', C.brand, '#fff'],
  banktransfer: ['Bank transfer', 'rgba(255,255,255,.1)', '#fff'],
};

function Footer({ s, focus }: { s: SiteSettings; focus?: 'social' | 'copy' }) {
  const f = s.content.footer;
  const social = Object.entries(s.social).filter(([, v]) => !!v);
  const legal = s.identity.legalName || s.identity.name;
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 p-3 text-white" style={{ background: C.navyDeep }}>
        <div>
          <p className="text-[11px] font-bold" style={display}>
            {f.callTitle}
          </p>
          <p className="mt-1 text-[9.5px] opacity-85">{s.contact.phone}</p>
          <p
            className={cn(
              'mt-3 text-[11px] font-bold',
              focus === 'social' && 'rounded ring-2 ring-[#4aa1d8] ring-offset-2 ring-offset-[#0b0f1c]',
            )}
            style={display}
          >
            Follow us
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {social.length === 0 && <span className="text-[9px] opacity-60">No profiles: section hidden</span>}
            {social.map(([k]) => (
              <span
                key={k}
                className="grid size-6 place-items-center rounded-full bg-white text-[8px] font-extrabold"
                style={{ color: C.navy }}
                title={k}
              >
                {SOCIAL[k] ?? k[0]}
              </span>
            ))}
          </div>
        </div>
        <div>
          {f.payments.length > 0 && (
            <>
              <p className="text-[11px] font-bold" style={display}>
                We accept
              </p>
              <div className="mt-1.5 flex flex-wrap gap-1">
                {f.payments.map((p) => {
                  const [l, bg, fg] = PAY[p] ?? [p, '#fff', '#000'];
                  return (
                    <span
                      key={p}
                      className="rounded px-1.5 py-1 text-[8px] font-extrabold"
                      style={{ background: bg, color: fg }}
                    >
                      {l}
                    </span>
                  );
                })}
              </div>
            </>
          )}
          {f.paymentLink.enabled && f.paymentLink.label && f.paymentLink.href && (
            <span
              className="mt-2 block rounded-full py-1 text-center text-[8.5px] font-bold uppercase"
              style={{ background: C.red }}
            >
              {f.paymentLink.label}
            </span>
          )}
        </div>
      </div>
      <div
        className="space-y-1 px-4 py-2.5 text-center text-[8.5px] leading-relaxed"
        style={{ background: C.brand, color: C.navyDeep }}
      >
        {f.legalNote && <p>{f.legalNote.replaceAll('{legalName}', legal)}</p>}
        <p className="font-semibold">© {legal}. All rights reserved.</p>
      </div>
    </div>
  );
}

function GoogleResult({ s }: { s: SiteSettings }) {
  const title = s.seo.titleTemplate.replace('%s', 'Air Conditioning Installation');
  return (
    <div className="space-y-3 bg-white p-4">
      <div className="flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] text-slate-500">
        <Search className="size-3" /> air conditioning nottingham
      </div>
      <div>
        <div className="flex items-center gap-2">
          <span className="grid size-6 shrink-0 place-items-center overflow-hidden rounded-full border bg-slate-50 [&_svg]:size-3.5">
            <Logo s={s} mark />
          </span>
          <span className="leading-tight">
            <span className="block text-[10.5px] text-[#202124]">{s.identity.name}</span>
            <span className="block text-[9.5px] text-[#4d5156]">{siteHost} › services</span>
          </span>
        </div>
        <p className="mt-1 truncate text-[14px] leading-snug text-[#1a0dab]">{title}</p>
        <p className="line-clamp-2 text-[10.5px] leading-snug text-[#4d5156]">{s.seo.defaultDescription}</p>
        {s.trust.showRating && s.trust.ratingValue && (
          <p className="mt-0.5 flex items-center gap-1 text-[9.5px] text-[#70757a]">
            <span className="text-[#e7711b]">★★★★★</span> Rating: {s.trust.ratingValue} · {s.trust.ratingCount} reviews
          </p>
        )}
      </div>
      <div className="overflow-hidden rounded-lg border">
        <div
          className="grid aspect-[1.91/1] place-items-center"
          style={{ background: s.seo.defaultOgImage ? `url(${s.seo.defaultOgImage}) center/cover` : C.ice }}
        >
          {!s.seo.defaultOgImage && <Logo s={s} />}
        </div>
        <div className="bg-slate-50 px-2.5 py-1.5">
          <p className="text-[8.5px] text-slate-500 uppercase">{siteHost}</p>
          <p className="truncate text-[10.5px] font-semibold text-slate-800">{title}</p>
        </div>
      </div>
      <p className="text-[9px] text-slate-400">Top: Google result. Bottom: link shared on Facebook or WhatsApp.</p>
    </div>
  );
}

function QuotePage({ s }: { s: SiteSettings }) {
  const q = s.content.quotePage;
  const [i, setI] = React.useState(0);
  React.useEffect(() => {
    if (q.ticker.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % q.ticker.length), 1800);
    return () => clearInterval(t);
  }, [q.ticker.length]);
  return (
    <div>
      <div className="bg-white px-4 py-5 text-center">
        <p className="text-[17px] leading-tight font-extrabold" style={{ ...display, color: C.navy }}>
          <Emphasis text={q.title} />
        </p>
        {q.intro && <p className="mx-auto mt-2 max-w-[90%] text-[10px] leading-relaxed text-slate-600">{q.intro}</p>}
        <div
          className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-[9.5px] font-medium"
          style={{ color: C.navy }}
        >
          {s.trust.showRating && s.trust.ratingValue && (
            <span>
              ★ {s.trust.ratingValue}/5 from {s.trust.ratingCount} reviews
            </span>
          )}
          {q.highlights.map((h) => {
            const I = (ICONS[h.icon as keyof typeof ICONS] ?? ICONS.shield).icon;
            return (
              <span key={h.text} className="flex items-center gap-1">
                <I className="size-3" style={{ color: C.red }} />
                {h.text}
              </span>
            );
          })}
        </div>
      </div>
      {q.ticker.length > 0 && (
        <div
          className="flex h-8 items-center justify-center gap-1.5 text-[11px] font-medium text-white"
          style={{ background: C.red }}
        >
          <Check className="size-3.5" style={{ color: '#86c5ea' }} strokeWidth={3} />
          {q.ticker[i % q.ticker.length]}
        </div>
      )}
    </div>
  );
}

function Menus({ s }: { s: SiteSettings }) {
  const c = s.content;
  return (
    <div className="space-y-3 p-3 text-white" style={{ background: C.navy }}>
      <p className="text-[9px] font-semibold uppercase opacity-60">Header → Air con (desktop drop-down)</p>
      <div className="grid grid-cols-2 gap-1.5">
        {c.servicesMenu.promos.map((p, i) => (
          <div
            key={i}
            className={cn('rounded-lg bg-white p-2 text-center', i === 0 && 'col-span-2')}
            style={{ color: C.navy }}
          >
            <p className="text-[10px] font-bold" style={display}>
              {p.title || '—'}
            </p>
            <span
              className="mt-1 inline-block rounded-full px-2 py-0.5 text-[8px] font-bold text-white uppercase"
              style={{ background: C.red }}
            >
              {p.cta || '—'}
            </span>
          </div>
        ))}
      </div>
      <p className="pt-1 text-[9px] font-semibold uppercase opacity-60">Header → Service areas</p>
      <div className="grid grid-cols-3 gap-1.5">
        {c.areasMenu.facts.map((f, i) => (
          <div key={i} className="rounded-lg bg-white p-2 text-center" style={{ color: C.navy }}>
            <p className="text-[16px] font-extrabold" style={display}>
              {f.big || '—'}
            </p>
            <p className="text-[7.5px] font-bold uppercase" style={{ color: C.brandDark }}>
              {f.small}
            </p>
            <p className="mt-0.5 text-[7.5px] leading-tight text-slate-500">{f.text}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

function Chat({ s }: { s: SiteSettings }) {
  const c = s.content.chat;
  if (!c.enabled)
    return (
      <div className="p-3 text-center text-[10px] text-slate-500" style={{ background: C.mist }}>
        Chat button hidden on the website
      </div>
    );
  const row = (label: string) => (
    <span
      key={label}
      className="flex items-center justify-between rounded-md border border-slate-200 px-2 py-1 text-[8.5px] font-semibold text-slate-800"
    >
      {label} <span style={{ color: C.brandDark }}>→</span>
    </span>
  );
  return (
    <div className="flex items-end justify-end gap-2 p-3" style={{ background: C.mist }}>
      <div className="w-52 overflow-hidden rounded-xl bg-white shadow">
        <div className="px-3 py-2 text-white" style={{ background: C.navy }}>
          <p className="text-[10px] font-bold">{c.teamName || s.identity.shortName}</p>
          {c.replyTime && <p className="text-[8.5px] opacity-70">{c.replyTime}</p>}
        </div>
        <div className="space-y-1.5 p-2.5">
          {c.greeting && (
            <p
              className="w-fit max-w-[90%] rounded-lg rounded-tl-sm px-2 py-1.5 text-[8.5px]"
              style={{ background: C.mist }}
            >
              {c.greeting}
            </p>
          )}
          {c.quickLinks.map((l) => row(l.label || 'Button'))}
          {c.showCall && row(`Call ${s.contact.phone}`)}
          {c.showWhatsApp && s.contact.whatsapp && row('Message us on WhatsApp')}
          {c.showCallback && (
            <div className="border-t border-slate-100 pt-1.5">
              <p className="text-[8.5px] font-semibold text-slate-800">{c.callbackTitle}</p>
              <div className="mt-1 h-4 rounded border border-slate-200" />
              <div className="mt-1 flex gap-1">
                <div className="h-4 flex-1 rounded border border-slate-200" />
                <span className="size-4 rounded" style={{ background: C.red }} />
              </div>
            </div>
          )}
        </div>
      </div>
      <span
        className="grid size-8 shrink-0 place-items-center rounded-full text-white shadow"
        style={{ background: C.red }}
      >
        <MessageCircle className="size-4" />
      </span>
    </div>
  );
}

// ---------------------------------------------------------------- frame
function Frame({ label, path, children }: { label: string; path: string; children: React.ReactNode }) {
  return (
    <figure className="overflow-hidden rounded-xl border bg-card shadow-card">
      <div className="flex items-center gap-2 border-b bg-muted/50 px-3 py-2">
        <span className="flex gap-1" aria-hidden>
          <span className="size-2 rounded-full bg-[#ff5f57]" />
          <span className="size-2 rounded-full bg-[#febc2e]" />
          <span className="size-2 rounded-full bg-[#28c840]" />
        </span>
        <span className="flex-1 truncate rounded-md bg-card px-2 py-0.5 text-center font-mono text-[10.5px] text-muted-foreground">
          {siteHost}
          {path}
        </span>
      </div>
      <div className="bg-white">{children}</div>
      <figcaption className="border-t px-3 py-2 text-[11.5px] text-muted-foreground">{label}</figcaption>
    </figure>
  );
}

export function SitePreview({ s, tab }: { s: SiteSettings; tab: string }) {
  let body: React.ReactNode;
  switch (tab) {
    case 'business':
      body = (
        <Frame label="Header and footer on every page" path="/">
          <Announcement s={s} />
          <Header s={s} />
          <div className="px-4 py-3 text-center text-[10px] text-slate-500" style={{ background: C.ice }}>
            {s.identity.tagline || 'Tagline'}
          </div>
          <Footer s={s} />
        </Frame>
      );
      break;
    case 'contact':
    case 'hours':
      body = (
        <Frame
          label={
            tab === 'hours'
              ? 'Opening hours as shown in the footer and contact page'
              : 'Contact details in the header and footer'
          }
          path="/contact"
        >
          <Header s={s} />
          <ContactCard s={s} />
        </Frame>
      );
      break;
    case 'trust':
      body = (
        <Frame label="Rating and accreditations near the top of the home page" path="/">
          <Header s={s} />
          <HeroRating s={s} />
        </Frame>
      );
      break;
    case 'social':
      body = (
        <Frame label="Social icons in the footer" path="/">
          <Footer s={s} focus="social" />
        </Frame>
      );
      break;
    case 'seo':
      body = (
        <Frame label="How a page appears on Google and when shared" path="/services">
          <GoogleResult s={s} />
        </Frame>
      );
      break;
    case 'announcement':
      body = (
        <Frame
          label={s.announcement.enabled ? 'The bar across the top of every page' : 'Announcement bar is off'}
          path="/"
        >
          <Announcement s={s} />
          {!s.announcement.enabled && (
            <div className="bg-slate-100 px-3 py-1.5 text-center text-[10px] text-slate-500">
              Turn it on to show a message here
            </div>
          )}
          <Header s={s} />
          <div className="h-16" style={{ background: C.ice }} />
        </Frame>
      );
      break;
    default:
      body = (
        <div className="grid gap-4">
          <Frame label="Top of the quote page" path="/get-a-quote">
            <QuotePage s={s} />
          </Frame>
          <Frame label="Header drop-downs (desktop)" path="/">
            <Menus s={s} />
          </Frame>
          <Frame label="Footer and chat button" path="/">
            <Footer s={s} focus="copy" />
            <Chat s={s} />
          </Frame>
        </div>
      );
  }
  return (
    <div className="grid gap-2">
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <span className="relative flex size-2">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-success opacity-60" />
          <span className="relative inline-flex size-2 rounded-full bg-success" />
        </span>
        Live preview · updates as you type, goes live when you save
      </p>
      {body}
      <p className="flex items-center gap-1 text-[11px] text-muted-foreground">
        <MapPin className="size-3" /> A close match of the website’s design; open the site after saving to see the real
        thing.
      </p>
    </div>
  );
}
