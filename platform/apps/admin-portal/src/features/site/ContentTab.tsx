/**
 * Site settings → Website copy. Everything is picked, dragged or switched rather than typed in a
 * special format: headlines highlight words by tapping them, links are chosen from a list, icons
 * from a grid, and every list reorders by drag and drop.
 */
import * as React from 'react';
import { MessageCircle, Phone, Plus } from 'lucide-react';
import { PAYMENT_METHODS, type SiteSettings } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';
import { Grid2, Section, SwitchField, TextAreaField, TextField, type Errors } from '@/components/cms/fields';
import { SortableList } from '@/components/cms/SortableList';
import { ICONS, IconPicker, type IconName } from '@/components/cms/IconPicker';
import { LinkPicker } from '@/components/cms/LinkPicker';
import { HighlightInput } from '@/components/cms/HighlightInput';
import { cn } from '@/lib/utils';

type Set = (p: (string | number)[], v: unknown) => void;
type Method = (typeof PAYMENT_METHODS)[number];
/** A trust point once loaded (old plain-text entries are converted when settings load). */
type Highlight = { icon: IconName; text: string };

export const PAYMENT_BADGES: Record<Method, { label: string; bg: string; fg: string; italic?: boolean }> = {
  visa: { label: 'VISA', bg: '#1a1f71', fg: '#fff', italic: true },
  mastercard: { label: 'Mastercard', bg: '#fff', fg: '#eb001b' },
  amex: { label: 'American Express', bg: '#2e77bc', fg: '#fff' },
  paypal: { label: 'PayPal', bg: '#fff', fg: '#003087', italic: true },
  applepay: { label: 'Apple Pay', bg: '#000', fg: '#fff' },
  googlepay: { label: 'Google Pay', bg: '#fff', fg: '#3c4043' },
  finance: { label: 'Finance', bg: '#4aa1d8', fg: '#fff' },
  banktransfer: { label: 'Bank transfer', bg: '#1c2033', fg: '#fff' },
};

function PaymentBadge({ m }: { m: Method }) {
  const b = PAYMENT_BADGES[m];
  return (
    <span
      className={cn(
        'inline-grid h-8 min-w-16 place-items-center rounded-md border px-2.5 text-[12px] font-extrabold',
        b.italic && 'italic',
      )}
      style={{ background: b.bg, color: b.fg }}
    >
      {b.label}
    </span>
  );
}

/** One-click additions for the scrolling banner and highlights. */
const TICKER_IDEAS = [
  'Fast And Easy',
  'Fixed Price Guarantee',
  'Professional Installations',
  'No Obligation Survey',
  'F-Gas Certified',
  'Free Home Survey',
  'Finance Available',
  '5-Star Rated',
];
const HIGHLIGHT_IDEAS: Highlight[] = [
  { icon: 'shield', text: 'F-Gas certified engineers' },
  { icon: 'pound', text: 'Fixed prices, no surprises' },
  { icon: 'calendar', text: 'Free, no-obligation survey' },
  { icon: 'checkCircle', text: 'Fully insured' },
  { icon: 'star', text: '5-star rated' },
  { icon: 'clock', text: 'Fast installation' },
];

function TextList({
  label,
  hint,
  items,
  onChange,
  max,
  maxLength,
  ideas,
  noun,
  errors,
  path,
}: {
  label: string;
  hint: string;
  items: string[];
  onChange: (v: string[]) => void;
  max: number;
  maxLength: number;
  ideas: string[];
  noun: string;
  errors: Errors;
  path: string;
}) {
  const unused = ideas.filter((i) => !items.some((x) => x.toLowerCase() === i.toLowerCase()));
  return (
    <div className="grid gap-2">
      <div>
        <p className="text-[13px] font-medium">{label}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
      </div>
      {items.length > 0 && (
        <SortableList
          compact
          items={items}
          onChange={onChange}
          itemLabel={(t, i) => `${noun} ${i + 1}${t ? ` “${t}”` : ''}`}
          render={(t, i) => (
            <Input
              value={t}
              maxLength={maxLength}
              aria-label={`${noun} ${i + 1}`}
              aria-invalid={!!errors[`${path}.${i}`]}
              placeholder={`Type a ${noun.toLowerCase()}…`}
              onChange={(e) => onChange(items.map((x, j) => (j === i ? e.target.value : x)))}
              className="h-8"
            />
          )}
        />
      )}
      {items.length < max && (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button type="button" variant="outline" size="sm" onClick={() => onChange([...items, ''])}>
            <Plus />
            Add your own
          </Button>
          {unused.slice(0, 5).map((idea) => (
            <button
              key={idea}
              type="button"
              onClick={() => onChange([...items, idea])}
              className="h-8 rounded-lg border border-dashed px-2.5 text-xs text-muted-foreground hover:border-primary hover:text-primary"
              title="Add this suggestion"
            >
              + {idea}
            </button>
          ))}
        </div>
      )}
      {items.length >= max && (
        <p className="text-xs text-muted-foreground">That’s the maximum of {max}. Remove one to add another.</p>
      )}
    </div>
  );
}

/** Trust points: an icon and a short line each, drag to reorder, one-click suggestions. */
function TrustPoints({
  items,
  onChange,
  errors,
}: {
  items: Highlight[];
  onChange: (v: Highlight[]) => void;
  errors: Errors;
}) {
  const max = 4;
  const unused = HIGHLIGHT_IDEAS.filter((i) => !items.some((x) => x.text.toLowerCase() === i.text.toLowerCase()));
  return (
    <div className="grid gap-2">
      <div>
        <p className="text-[13px] font-medium">Trust points</p>
        <p className="text-xs text-muted-foreground">
          Short reassurances shown next to your star rating, each with its own icon. Drag to reorder.
        </p>
      </div>
      {items.length > 0 && (
        <SortableList
          compact
          items={items}
          onChange={onChange}
          itemLabel={(t, i) => `Trust point ${i + 1}${t.text ? ` “${t.text}”` : ''}`}
          render={(t, i) => (
            <div className="flex items-center gap-2">
              <div className="w-40 shrink-0">
                <IconPicker
                  value={t.icon}
                  label={`Icon for trust point ${i + 1}`}
                  onChange={(icon) => onChange(items.map((x, j) => (j === i ? { ...x, icon } : x)))}
                />
              </div>
              <Input
                value={t.text}
                maxLength={60}
                aria-label={`Trust point ${i + 1}`}
                aria-invalid={!!errors[`content.quotePage.highlights.${i}.text`]}
                placeholder="Type a trust point…"
                onChange={(e) => onChange(items.map((x, j) => (j === i ? { ...x, text: e.target.value } : x)))}
                className="h-9"
              />
            </div>
          )}
        />
      )}
      {items.length < max ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => onChange([...items, { icon: 'check', text: '' }])}
          >
            <Plus />
            Add your own
          </Button>
          {unused.slice(0, 4).map((idea) => {
            const I = ICONS[idea.icon].icon;
            return (
              <button
                key={idea.text}
                type="button"
                onClick={() => onChange([...items, idea])}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-dashed px-2.5 text-xs text-muted-foreground hover:border-primary hover:text-primary"
                title="Add this suggestion"
              >
                <I className="size-3.5" />
                {idea.text}
              </button>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">That’s the maximum of {max}. Remove one to add another.</p>
      )}
    </div>
  );
}

export function ContentTab({ s, set, errors }: { s: SiteSettings; set: Set; errors: Errors }) {
  const c = s.content;
  const e = (p: string) => errors[`content.${p}`];
  const contact = { email: s.contact.email, whatsapp: s.contact.whatsapp };
  const legal = s.identity.legalName || s.identity.name;
  const legalOn = c.footer.legalNote.startsWith('{legalName}');
  const legalRest = legalOn ? c.footer.legalNote.replace(/^\{legalName\}\s*/, '') : c.footer.legalNote;
  const setLegal = (on: boolean, rest: string) =>
    set(['content', 'footer', 'legalNote'], on ? `{legalName} ${rest}`.trim() : rest);
  const unusedPayments = PAYMENT_METHODS.filter((m) => !c.footer.payments.includes(m));

  return (
    <>
      <Section title="Quote page" description="The top of the “Get a quote” page, above the instant price calculator.">
        <HighlightInput
          label="Headline"
          max={120}
          value={c.quotePage.title}
          onChange={(v) => set(['content', 'quotePage', 'title'], v)}
          error={e('quotePage.title')}
        />
        <TextAreaField
          label="Intro"
          rows={2}
          max={300}
          value={c.quotePage.intro}
          onChange={(v) => set(['content', 'quotePage', 'intro'], v)}
          error={e('quotePage.intro')}
        />
        <TrustPoints
          items={c.quotePage.highlights}
          onChange={(v) => set(['content', 'quotePage', 'highlights'], v)}
          errors={errors}
        />
        <TextList
          label="Scrolling banner"
          hint="Messages that rotate in the red band. Remove them all to hide the band."
          noun="Message"
          items={c.quotePage.ticker}
          onChange={(v) => set(['content', 'quotePage', 'ticker'], v)}
          max={8}
          maxLength={40}
          ideas={TICKER_IDEAS}
          errors={errors}
          path="content.quotePage.ticker"
        />
      </Section>

      <Section
        title="Air con menu: promo cards"
        description="Cards in the header’s “Air con” drop-down on desktop. The first card is shown large. Drag to reorder."
      >
        {c.servicesMenu.promos.length > 0 && (
          <SortableList
            items={c.servicesMenu.promos}
            onChange={(v) => set(['content', 'servicesMenu', 'promos'], v)}
            itemLabel={(p, i) => `Card ${i + 1}${p.title ? ` “${p.title}”` : ''}`}
            render={(p, i) => (
              <div className="grid gap-3 sm:grid-cols-[1.3fr_1fr_1.3fr]">
                <TextField
                  label={i === 0 ? 'Title (large card)' : 'Title'}
                  max={60}
                  value={p.title}
                  onChange={(v) => set(['content', 'servicesMenu', 'promos', i, 'title'], v)}
                  error={e(`servicesMenu.promos.${i}.title`)}
                  placeholder="Need a new air con system?"
                />
                <TextField
                  label="Button text"
                  max={30}
                  value={p.cta}
                  onChange={(v) => set(['content', 'servicesMenu', 'promos', i, 'cta'], v)}
                  error={e(`servicesMenu.promos.${i}.cta`)}
                  placeholder="Get an instant quote"
                />
                <LinkPicker
                  label="Button goes to"
                  value={p.href}
                  onChange={(v) => set(['content', 'servicesMenu', 'promos', i, 'href'], v)}
                  error={e(`servicesMenu.promos.${i}.href`)}
                  contact={contact}
                />
              </div>
            )}
          />
        )}
        {c.servicesMenu.promos.length < 3 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="justify-self-start"
            onClick={() =>
              set(
                ['content', 'servicesMenu', 'promos'],
                [...c.servicesMenu.promos, { title: '', cta: 'Find out more', href: '/contact' }],
              )
            }
          >
            <Plus />
            Add card
          </Button>
        )}
      </Section>

      <Section
        title="Areas menu: key facts"
        description="Big numbers in the header’s “Service areas” drop-down on desktop, e.g. “25 mile radius”."
      >
        {c.areasMenu.facts.length > 0 && (
          <SortableList
            items={c.areasMenu.facts}
            onChange={(v) => set(['content', 'areasMenu', 'facts'], v)}
            itemLabel={(f, i) => `Fact ${i + 1}${f.big ? ` “${f.big} ${f.small}”` : ''}`}
            render={(f, i) => (
              <div className="grid gap-3 sm:grid-cols-[150px_90px_1fr] sm:items-start">
                <div className="grid gap-1.5">
                  <span className="text-[13px] font-medium">Icon</span>
                  <IconPicker value={f.icon} onChange={(v) => set(['content', 'areasMenu', 'facts', i, 'icon'], v)} />
                </div>
                <TextField
                  label="Number"
                  max={8}
                  value={f.big}
                  onChange={(v) => set(['content', 'areasMenu', 'facts', i, 'big'], v)}
                  error={e(`areasMenu.facts.${i}.big`)}
                  placeholder="25"
                />
                <TextField
                  label="What it measures"
                  max={30}
                  value={f.small}
                  onChange={(v) => set(['content', 'areasMenu', 'facts', i, 'small'], v)}
                  error={e(`areasMenu.facts.${i}.small`)}
                  placeholder="mile radius"
                />
                <TextField
                  className="sm:col-span-3"
                  label="Short line underneath"
                  max={80}
                  value={f.text}
                  onChange={(v) => set(['content', 'areasMenu', 'facts', i, 'text'], v)}
                  error={e(`areasMenu.facts.${i}.text`)}
                  placeholder="Covering Nottingham & Nottinghamshire"
                />
              </div>
            )}
          />
        )}
        {c.areasMenu.facts.length < 3 && (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="justify-self-start"
            onClick={() =>
              set(
                ['content', 'areasMenu', 'facts'],
                [...c.areasMenu.facts, { icon: 'check', big: '', small: '', text: '' }],
              )
            }
          >
            <Plus />
            Add fact
          </Button>
        )}
      </Section>

      <Section title="Footer" description="The bottom of every page.">
        <TextField
          label="Call-back heading"
          max={60}
          value={c.footer.callTitle}
          onChange={(v) => set(['content', 'footer', 'callTitle'], v)}
          error={e('footer.callTitle')}
        />

        <div className="grid gap-2 rounded-xl border bg-muted/20 p-3.5">
          <div>
            <p className="text-[13px] font-medium">Payment methods</p>
            <p className="text-xs text-muted-foreground">
              Shown under “We accept”. Drag to change the order; remove them all to hide the section.
            </p>
          </div>
          {c.footer.payments.length > 0 ? (
            <SortableList
              compact
              items={c.footer.payments}
              onChange={(v) => set(['content', 'footer', 'payments'], v)}
              itemLabel={(m) => PAYMENT_BADGES[m].label}
              render={(m) => (
                <div className="flex h-8 items-center gap-3">
                  <PaymentBadge m={m} />
                </div>
              )}
            />
          ) : (
            <p className="rounded-lg border border-dashed p-3 text-center text-xs text-muted-foreground">
              No payment methods shown.
            </p>
          )}
          {unusedPayments.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs text-muted-foreground">Add:</span>
              {unusedPayments.map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => set(['content', 'footer', 'payments'], [...c.footer.payments, m])}
                  className="h-8 rounded-lg border border-dashed px-2.5 text-xs font-medium text-muted-foreground hover:border-primary hover:text-primary"
                >
                  + {PAYMENT_BADGES[m].label}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid gap-3 rounded-xl border bg-muted/20 p-3.5">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[13px] font-medium">Payment button</p>
              <p className="text-xs text-muted-foreground">
                A red button under the payment methods, e.g. “Make a payment”.
              </p>
            </div>
            <Switch
              checked={c.footer.paymentLink.enabled}
              onCheckedChange={(v) => set(['content', 'footer', 'paymentLink', 'enabled'], v)}
              aria-label="Show the payment button"
            />
          </div>
          {c.footer.paymentLink.enabled && (
            <Grid2>
              <TextField
                label="Button text"
                max={30}
                value={c.footer.paymentLink.label}
                onChange={(v) => set(['content', 'footer', 'paymentLink', 'label'], v)}
                error={e('footer.paymentLink.label')}
                placeholder="Make a payment"
              />
              <LinkPicker
                label="Button goes to"
                allowPayment
                value={c.footer.paymentLink.href}
                onChange={(v) => set(['content', 'footer', 'paymentLink', 'href'], v)}
                error={e('footer.paymentLink.href')}
                contact={contact}
              />
            </Grid2>
          )}
        </div>

        <div className="grid gap-2">
          <SwitchField
            label="Start the small print with your company’s legal name"
            hint={`Adds “${legal}” at the start, kept up to date from Business details.`}
            value={legalOn}
            onChange={(on) => setLegal(on, legalRest)}
          />
          <TextAreaField
            label="Small print"
            rows={3}
            max={380}
            value={legalRest}
            onChange={(v) => setLegal(legalOn, v.replace(/\{legalName\}/g, ''))}
            error={e('footer.legalNote')}
            hint={
              legalOn
                ? `Shown as: “${legal} ${legalRest || '…'}”`
                : 'At the very bottom of every page. If you offer finance, check the exact wording with your accountant.'
            }
          />
        </div>
      </Section>

      <Section
        title="Chat button"
        description="The round red button in the corner of every page."
        actions={
          <Switch
            checked={c.chat.enabled}
            onCheckedChange={(v) => set(['content', 'chat', 'enabled'], v)}
            aria-label="Show the chat button"
          />
        }
      >
        {!c.chat.enabled ? (
          <p className="rounded-lg border border-dashed p-4 text-center text-[13px] text-muted-foreground">
            The chat button is hidden on the website. Switch it on to set it up.
          </p>
        ) : (
          <>
            <Grid2>
              <TextField
                label="Team name"
                max={40}
                value={c.chat.teamName}
                onChange={(v) => set(['content', 'chat', 'teamName'], v)}
                error={e('chat.teamName')}
                placeholder="NXTGEN team"
              />
              <TextField
                label="Reply time"
                max={60}
                value={c.chat.replyTime}
                onChange={(v) => set(['content', 'chat', 'replyTime'], v)}
                error={e('chat.replyTime')}
                placeholder="Typically replies in minutes"
                hint="Leave empty to hide."
              />
            </Grid2>
            <TextAreaField
              label="Welcome message"
              rows={2}
              max={200}
              value={c.chat.greeting}
              onChange={(v) => set(['content', 'chat', 'greeting'], v)}
              error={e('chat.greeting')}
              hint="The first message visitors see."
            />

            <div className="grid gap-2">
              <div>
                <p className="text-[13px] font-medium">Quick buttons</p>
                <p className="text-xs text-muted-foreground">Up to 4 shortcut buttons in the chat. Drag to reorder.</p>
              </div>
              {c.chat.quickLinks.length > 0 && (
                <SortableList
                  items={c.chat.quickLinks}
                  onChange={(v) => set(['content', 'chat', 'quickLinks'], v)}
                  itemLabel={(l, i) => `Button ${i + 1}${l.label ? ` “${l.label}”` : ''}`}
                  render={(l, i) => (
                    <Grid2>
                      <TextField
                        label="Button text"
                        max={40}
                        value={l.label}
                        onChange={(v) => set(['content', 'chat', 'quickLinks', i, 'label'], v)}
                        error={e(`chat.quickLinks.${i}.label`)}
                        placeholder="Get an instant quote"
                      />
                      <LinkPicker
                        label="Goes to"
                        value={l.href}
                        onChange={(v) => set(['content', 'chat', 'quickLinks', i, 'href'], v)}
                        error={e(`chat.quickLinks.${i}.href`)}
                        contact={contact}
                      />
                    </Grid2>
                  )}
                />
              )}
              {c.chat.quickLinks.length < 4 && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="justify-self-start"
                  onClick={() =>
                    set(['content', 'chat', 'quickLinks'], [...c.chat.quickLinks, { label: '', href: '/get-a-quote' }])
                  }
                >
                  <Plus />
                  Add button
                </Button>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              <SwitchField
                label={`Show “Call ${s.contact.phone || 'us'}”`}
                value={c.chat.showCall}
                onChange={(v) => set(['content', 'chat', 'showCall'], v)}
              />
              <SwitchField
                label="Show “Message us on WhatsApp”"
                hint={s.contact.whatsapp ? undefined : 'Add your WhatsApp link under Contact first.'}
                value={c.chat.showWhatsApp && !!s.contact.whatsapp}
                onChange={(v) => set(['content', 'chat', 'showWhatsApp'], v)}
                disabled={!s.contact.whatsapp}
              />
            </div>

            <div className="grid gap-3 rounded-xl border bg-muted/20 p-3.5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-[13px] font-medium">Call-back request form</p>
                  <p className="text-xs text-muted-foreground">
                    Visitors leave their name and number; it arrives in Leads.
                  </p>
                </div>
                <Switch
                  checked={c.chat.showCallback}
                  onCheckedChange={(v) => set(['content', 'chat', 'showCallback'], v)}
                  aria-label="Show the call-back form"
                />
              </div>
              {c.chat.showCallback && (
                <Grid2>
                  <TextField
                    label="Form heading"
                    max={60}
                    value={c.chat.callbackTitle}
                    onChange={(v) => set(['content', 'chat', 'callbackTitle'], v)}
                    error={e('chat.callbackTitle')}
                  />
                  <TextField
                    label="After they send it"
                    max={120}
                    value={c.chat.thanksMessage}
                    onChange={(v) => set(['content', 'chat', 'thanksMessage'], v)}
                    error={e('chat.thanksMessage')}
                    hint={`Shown as: “Thanks Sarah! ${c.chat.thanksMessage}”`}
                  />
                </Grid2>
              )}
            </div>
          </>
        )}
      </Section>

      <Section title="Service pages" description="The banner at the bottom of every service page.">
        <TextAreaField
          label="Call to action"
          rows={2}
          max={200}
          value={c.serviceCta.text}
          onChange={(v) => set(['content', 'serviceCta', 'text'], v)}
          error={e('serviceCta.text')}
        />
        <p className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="flex items-center gap-1">
            <MessageCircle className="size-3.5" /> “Get a quote” button
          </span>
          <span className="flex items-center gap-1">
            <Phone className="size-3.5" /> your phone number
          </span>
          are added automatically.
        </p>
      </Section>
    </>
  );
}

// ---------------------------------------------------------------- Google & browser-tab title
const SEPARATORS = [
  { v: ' | ', label: '|' },
  { v: ' – ', label: '–' },
  { v: ' · ', label: '·' },
  { v: ' - ', label: '-' },
];

/** "%s | NXTGEN" ⇄ { order, sep, brand } */
function parseTemplate(t: string) {
  for (const { v } of SEPARATORS) {
    if (t.startsWith(`%s${v}`)) return { order: 'page-first' as const, sep: v, brand: t.slice(2 + v.length) };
    if (t.endsWith(`${v}%s`)) return { order: 'brand-first' as const, sep: v, brand: t.slice(0, -2 - v.length) };
  }
  if (t.trim() === '%s') return { order: 'page-only' as const, sep: ' | ', brand: '' };
  return { order: 'page-first' as const, sep: ' | ', brand: t.replace('%s', '').replace(/^[\s|–·-]+|[\s|–·-]+$/g, '') };
}

export function TitleBuilder({
  value,
  onChange,
  businessName,
  error,
}: {
  value: string;
  onChange: (t: string) => void;
  businessName: string;
  error?: string;
}) {
  const p = parseTemplate(value);
  const build = (o: typeof p) =>
    o.order === 'page-only' ? '%s' : o.order === 'page-first' ? `%s${o.sep}${o.brand}` : `${o.brand}${o.sep}%s`;
  const update = (patch: Partial<typeof p>) => onChange(build({ ...p, ...patch }));
  const example = build(p).replace('%s', 'Air Conditioning Installation');
  const layouts = [
    { v: 'page-first', label: 'Page, then business' },
    { v: 'brand-first', label: 'Business, then page' },
    { v: 'page-only', label: 'Page title only' },
  ] as const;
  return (
    <div className="grid gap-3">
      <div>
        <p className="text-[13px] font-medium">Page titles on Google and in the browser tab</p>
        <p className="text-xs text-muted-foreground">
          Every page’s title is combined with your business name like this:
        </p>
      </div>
      <div
        className="inline-flex flex-wrap gap-1 justify-self-start rounded-lg border bg-muted/60 p-0.5"
        role="radiogroup"
        aria-label="Title layout"
      >
        {layouts.map((l) => (
          <button
            key={l.v}
            type="button"
            role="radio"
            aria-checked={p.order === l.v}
            onClick={() => update({ order: l.v, brand: p.brand || businessName })}
            className={cn(
              'h-8 rounded-md px-3 text-[13px] font-medium text-muted-foreground hover:text-foreground',
              p.order === l.v && 'bg-card text-foreground shadow-card',
            )}
          >
            {l.label}
          </button>
        ))}
      </div>
      {p.order !== 'page-only' && (
        <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
          <div className="grid gap-1.5">
            <span className="text-[13px] font-medium">Divider</span>
            <div className="flex gap-1" role="radiogroup" aria-label="Divider">
              {SEPARATORS.map((s) => (
                <button
                  key={s.v}
                  type="button"
                  role="radio"
                  aria-checked={p.sep === s.v}
                  aria-label={`Divider ${s.label}`}
                  onClick={() => update({ sep: s.v })}
                  className={cn(
                    'grid size-9 place-items-center rounded-lg border bg-card text-base font-semibold',
                    p.sep === s.v && 'border-primary bg-primary text-primary-foreground',
                  )}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>
          <TextField
            label="Business name in titles"
            max={60}
            value={p.brand}
            onChange={(brand) => update({ brand: brand.replace(/%s/g, '') })}
            placeholder={businessName}
          />
        </div>
      )}
      <div className="rounded-lg border bg-card px-3 py-2">
        <p className="text-[11px] text-muted-foreground">Example</p>
        <p className="truncate text-[15px] text-[#1a0dab] dark:text-[#8ab4f8]">{example}</p>
      </div>
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
