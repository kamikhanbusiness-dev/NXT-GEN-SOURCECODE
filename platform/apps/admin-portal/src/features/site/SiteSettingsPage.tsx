/** Site settings: business details, contact, hours, trust, socials, SEO, announcement bar. */
import * as React from 'react';
import { useBlocker } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import {
  AlertCircle,
  Building2,
  Clock,
  Megaphone,
  Phone,
  Plus,
  Save,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  Type,
  Undo2,
} from 'lucide-react';
import { siteSettingsSchema, withContentDefaults, type SiteSettings } from '@nxtgen/shared-types';
import { SitePreview } from './SitePreview';
import { ContentTab, TitleBuilder } from './ContentTab';
import { LinkPicker } from '@/components/cms/LinkPicker';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/common/PageHeader';
import { ErrorState } from '@/components/common/ErrorState';
import { useConfirm } from '@/components/common/ConfirmDialog';
import {
  Grid2,
  NumberField,
  Section,
  SwitchField,
  TextField,
  hasErrorUnder,
  issuesToErrors,
  setIn,
  type Errors,
} from '@/components/cms/fields';
import { raw } from '@/components/resource/ResourcePage';
import { useAuth } from '@/lib/auth';
import { toastError } from '@/lib/toast-error';
import { ago, cn } from '@/lib/utils';

type Versioned<T> = { data: T; version: number; updatedAt: string };
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

const TABS = [
  { id: 'business', label: 'Business', icon: Building2, paths: ['identity'] },
  { id: 'contact', label: 'Contact', icon: Phone, paths: ['contact'] },
  { id: 'hours', label: 'Opening hours', icon: Clock, paths: ['hours'] },
  { id: 'trust', label: 'Reviews & trust', icon: ShieldCheck, paths: ['trust'] },
  { id: 'social', label: 'Social', icon: Share2, paths: ['social'] },
  { id: 'seo', label: 'SEO & analytics', icon: Search, paths: ['seo'] },
  { id: 'announcement', label: 'Announcement', icon: Megaphone, paths: ['announcement'] },
  { id: 'copy', label: 'Website copy', icon: Type, paths: ['content'] },
] as const;

export function useDirtyGuard(dirty: boolean) {
  const confirm = useConfirm();
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) => dirty && currentLocation.pathname !== nextLocation.pathname,
  );
  React.useEffect(() => {
    if (blocker.state !== 'blocked') return;
    void confirm({
      title: 'Leave without saving?',
      description: 'Your changes on this screen will be lost.',
      confirmLabel: 'Leave',
      destructive: true,
    }).then((ok) => (ok ? blocker.proceed() : blocker.reset()));
  }, [blocker.state]); // eslint-disable-line react-hooks/exhaustive-deps
  React.useEffect(() => {
    if (!dirty) return;
    const h = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [dirty]);
}

/** Floating save bar shown while a settings-style screen has unsaved changes. */
export function SaveBar({
  dirty,
  saving,
  errorCount,
  onSave,
  onReset,
  canSave,
}: {
  dirty: boolean;
  saving: boolean;
  errorCount: number;
  onSave: () => void;
  onReset: () => void;
  canSave: boolean;
}) {
  if (!dirty || !canSave) return null;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4 lg:pl-60">
      <div
        className="pointer-events-auto flex animate-pop items-center gap-3 rounded-xl border bg-popover py-2 pl-4 pr-2 shadow-pop"
        role="region"
        aria-label="Unsaved changes"
      >
        {errorCount > 0 ? (
          <span className="flex items-center gap-1.5 text-[13px] text-destructive">
            <AlertCircle className="size-4" />
            {errorCount} {errorCount === 1 ? 'field needs' : 'fields need'} attention
          </span>
        ) : (
          <span className="flex items-center gap-2 text-[13px]">
            <span className="size-1.5 rounded-full bg-warning" />
            Unsaved changes
          </span>
        )}
        <Button variant="ghost" size="sm" onClick={onReset}>
          <Undo2 />
          Reset
        </Button>
        <Button size="sm" onClick={onSave} disabled={saving || errorCount > 0}>
          {saving ? <Spinner /> : <Save />}
          Save
        </Button>
      </div>
    </div>
  );
}

export function SiteSettingsPage() {
  const qc = useQueryClient();
  const { can } = useAuth();
  const canEdit = can('admin');
  const q = useQuery({
    queryKey: ['settings'],
    queryFn: () => raw('GET', '/admin/v1/settings') as Promise<Versioned<SiteSettings>>,
    refetchOnWindowFocus: false,
  });
  const [data, setData] = React.useState<SiteSettings | null>(null);
  const [tab, setTab] = React.useState<string>('business');
  // Normalise what's stored (older settings have no `content` group yet → default copy).
  const original = React.useMemo<SiteSettings | null>(() => {
    if (!q.data) return null;
    const r = siteSettingsSchema.safeParse(q.data.data);
    return r.success
      ? r.data
      : { ...q.data.data, content: withContentDefaults((q.data.data as Partial<SiteSettings>).content) };
  }, [q.data]);
  React.useEffect(() => {
    if (original) setData(structuredClone(original));
  }, [original]);

  const parsed = React.useMemo(() => (data ? siteSettingsSchema.safeParse(data) : null), [data]);
  const errors: Errors = parsed && !parsed.success ? issuesToErrors(parsed.error.issues) : {};
  const dirty = !!data && !!original && JSON.stringify(data) !== JSON.stringify(original);
  useDirtyGuard(dirty);

  const save = useMutation({
    mutationFn: () =>
      raw('PUT', '/admin/v1/settings', { version: q.data!.version, data: parsed!.data }) as Promise<
        Versioned<SiteSettings>
      >,
    onSuccess: (r) => {
      qc.setQueryData(['settings'], r);
      toast.success('Settings saved', { description: 'The website updates within a few seconds.' });
    },
    onError: toastError,
  });

  if (q.error)
    return (
      <div className="rounded-xl border bg-card">
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </div>
    );
  if (!data) return <Skeleton className="h-[520px] rounded-xl" />;

  const set = (path: (string | number)[], v: unknown) => setData((d) => setIn(d!, path, v));
  const e = (p: string) => errors[p];
  const s = data;

  return (
    <>
      <PageHeader
        title="Site settings"
        description="Details used across the whole website: header, footer, contact page, Google listing and every “Call us” button."
        meta={<span>Last saved {ago(q.data!.updatedAt)}</span>}
      />
      {!canEdit && (
        <p className="mb-4 rounded-lg border bg-muted/50 px-3 py-2 text-[13px] text-muted-foreground">
          Only admins can change site settings. You can view them.
        </p>
      )}
      <Tabs value={tab} onValueChange={setTab}>
        <div className="scrollbar-thin -mx-1 overflow-x-auto px-1 pb-1">
          <TabsList>
            {TABS.map((t) => (
              <TabsTrigger key={t.id} value={t.id}>
                <t.icon />
                {t.label}
                {t.paths.some((p) => hasErrorUnder(errors, p)) && (
                  <span className="size-1.5 rounded-full bg-destructive" aria-label="has problems" />
                )}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <div className="mt-5 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_400px] 2xl:grid-cols-[minmax(0,1fr)_460px]">
          <fieldset disabled={!canEdit} className="min-w-0 pb-24">
            <TabsContent value="business" className="mt-0 grid gap-5">
              <Section title="Business identity">
                <Grid2>
                  <TextField
                    label="Business name"
                    max={80}
                    value={s.identity.name}
                    onChange={(v) => set(['identity', 'name'], v)}
                    error={e('identity.name')}
                  />
                  <TextField
                    label="Short name"
                    max={30}
                    value={s.identity.shortName}
                    onChange={(v) => set(['identity', 'shortName'], v)}
                    error={e('identity.shortName')}
                    hint="Used where space is tight."
                  />
                </Grid2>
                <TextField
                  label="Legal name"
                  max={120}
                  value={s.identity.legalName}
                  onChange={(v) => set(['identity', 'legalName'], v)}
                  error={e('identity.legalName')}
                  hint="As registered at Companies House, e.g. “NXTGEN Air Conditioning Limited”. Shown in the footer."
                />
                <Grid2>
                  <TextField
                    label="Company number"
                    max={8}
                    value={s.identity.companyNumber ?? ''}
                    onChange={(v) => set(['identity', 'companyNumber'], v)}
                    error={e('identity.companyNumber')}
                    hint="Companies House number. Shown in the footer."
                  />
                  <TextField
                    label="Registered office"
                    max={200}
                    value={s.identity.registeredOffice ?? ''}
                    onChange={(v) => set(['identity', 'registeredOffice'], v)}
                    error={e('identity.registeredOffice')}
                    hint="One line, as on Companies House. Shown in the footer."
                  />
                </Grid2>
                <TextField
                  label="Tagline"
                  max={160}
                  value={s.identity.tagline}
                  onChange={(v) => set(['identity', 'tagline'], v)}
                  error={e('identity.tagline')}
                />
                <TextField
                  label="Logo URL"
                  mono
                  value={s.identity.logoUrl ?? ''}
                  onChange={(v) => set(['identity', 'logoUrl'], v || undefined)}
                  error={e('identity.logoUrl')}
                  hint="Optional. Leave empty to use the standard NXTGEN logo."
                />
              </Section>
            </TabsContent>

            <TabsContent value="contact" className="mt-0 grid gap-5">
              <Section title="Phone & email" description="Every “Call us” button on the site uses this number.">
                <Grid2>
                  <TextField
                    label="Phone"
                    type="tel"
                    max={20}
                    value={s.contact.phone}
                    onChange={(v) => set(['contact', 'phone'], v)}
                    error={e('contact.phone')}
                    placeholder="0115 000 0000"
                  />
                  <TextField
                    label="Email"
                    type="email"
                    value={s.contact.email}
                    onChange={(v) => set(['contact', 'email'], v)}
                    error={e('contact.email')}
                  />
                </Grid2>
                <TextField
                  label="WhatsApp link"
                  mono
                  value={s.contact.whatsapp ?? ''}
                  onChange={(v) => set(['contact', 'whatsapp'], v || undefined)}
                  error={e('contact.whatsapp')}
                  placeholder="https://wa.me/44…"
                />
              </Section>
              <Section
                title="Address"
                description="Used in the footer and Google’s business details (structured data)."
              >
                <TextField
                  label="Street"
                  max={120}
                  value={s.contact.address.street}
                  onChange={(v) => set(['contact', 'address', 'street'], v)}
                  error={e('contact.address.street')}
                />
                <Grid2>
                  <TextField
                    label="Town / city"
                    max={80}
                    value={s.contact.address.locality}
                    onChange={(v) => set(['contact', 'address', 'locality'], v)}
                    error={e('contact.address.locality')}
                  />
                  <TextField
                    label="County"
                    max={80}
                    value={s.contact.address.region}
                    onChange={(v) => set(['contact', 'address', 'region'], v)}
                    error={e('contact.address.region')}
                  />
                </Grid2>
                <Grid2>
                  <TextField
                    label="Postcode"
                    max={10}
                    value={s.contact.address.postcode}
                    onChange={(v) => set(['contact', 'address', 'postcode'], v.toUpperCase())}
                    error={e('contact.address.postcode')}
                  />
                </Grid2>
                <SwitchField
                  label="Hide the street address"
                  hint="For home-based businesses: only the town is shown."
                  value={s.contact.hideStreet}
                  onChange={(v) => set(['contact', 'hideStreet'], v)}
                />
              </Section>
            </TabsContent>

            <TabsContent value="hours" className="mt-0 grid gap-5">
              <Section
                title="Opening hours"
                description="Shown on the contact page and to Google. Group days with the same hours."
                actions={
                  s.hours.length < 7 && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        set(
                          ['hours'],
                          [
                            ...s.hours,
                            { days: ['Saturday'], label: 'Saturday', opens: '09:00', closes: '13:00', note: '' },
                          ],
                        )
                      }
                    >
                      <Plus />
                      Add row
                    </Button>
                  )
                }
              >
                {s.hours.length === 0 && <p className="text-[13px] text-muted-foreground">No hours yet.</p>}
                {s.hours.map((h, i) => (
                  <div
                    key={i}
                    className={cn(
                      'grid gap-3 rounded-lg border bg-muted/30 p-3',
                      hasErrorUnder(errors, `hours.${i}`) && 'border-destructive/50',
                    )}
                  >
                    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Days">
                      {DAYS.map((d) => {
                        const on = h.days.includes(d);
                        return (
                          <button
                            key={d}
                            type="button"
                            aria-pressed={on}
                            onClick={() =>
                              set(
                                ['hours', i, 'days'],
                                on ? h.days.filter((x) => x !== d) : DAYS.filter((x) => x === d || h.days.includes(x)),
                              )
                            }
                            className={cn(
                              'h-7 rounded-md border px-2.5 text-xs font-medium',
                              on
                                ? 'border-primary bg-primary text-primary-foreground'
                                : 'bg-card text-muted-foreground hover:text-foreground',
                            )}
                          >
                            {d.slice(0, 3)}
                          </button>
                        );
                      })}
                      <Button
                        variant="ghost"
                        size="icon-sm"
                        className="ml-auto hover:text-destructive"
                        aria-label="Remove row"
                        onClick={() =>
                          set(
                            ['hours'],
                            s.hours.filter((_, j) => j !== i),
                          )
                        }
                      >
                        <Trash2 />
                      </Button>
                    </div>
                    {e(`hours.${i}.days`) && <p className="text-xs text-destructive">{e(`hours.${i}.days`)}</p>}
                    <div className="grid gap-3 sm:grid-cols-[1.4fr_1fr_1fr_1.4fr]">
                      <TextField
                        label="Label"
                        max={40}
                        value={h.label}
                        onChange={(v) => set(['hours', i, 'label'], v)}
                        error={e(`hours.${i}.label`)}
                        placeholder="Mon – Fri"
                      />
                      <TextField
                        label="Opens"
                        type="time"
                        value={h.opens ?? ''}
                        onChange={(v) => set(['hours', i, 'opens'], v || undefined)}
                        error={e(`hours.${i}.opens`)}
                      />
                      <TextField
                        label="Closes"
                        type="time"
                        value={h.closes ?? ''}
                        onChange={(v) => set(['hours', i, 'closes'], v || undefined)}
                        error={e(`hours.${i}.closes`)}
                      />
                      <TextField
                        label="Note"
                        max={60}
                        value={h.note}
                        onChange={(v) => set(['hours', i, 'note'], v)}
                        placeholder="Emergencies 24/7"
                      />
                    </div>
                  </div>
                ))}
              </Section>
            </TabsContent>

            <TabsContent value="trust" className="mt-0 grid gap-5">
              <Section title="Review rating" description="Google only allows star ratings that come from real reviews.">
                <SwitchField
                  label="Show the star rating on the website"
                  value={s.trust.showRating}
                  onChange={(v) => set(['trust', 'showRating'], v)}
                />
                <div className="grid gap-4 sm:grid-cols-3">
                  <NumberField
                    label="Rating"
                    min={1}
                    max={5}
                    step={0.1}
                    suffix="/ 5"
                    value={s.trust.ratingValue}
                    onChange={(v) => set(['trust', 'ratingValue'], v)}
                    error={e('trust.ratingValue')}
                  />
                  <NumberField
                    label="Number of reviews"
                    min={0}
                    value={s.trust.ratingCount}
                    onChange={(v) => set(['trust', 'ratingCount'], v === undefined ? undefined : Math.round(v))}
                    error={e('trust.ratingCount')}
                  />
                  <TextField
                    label="Source"
                    max={40}
                    value={s.trust.ratingSource}
                    onChange={(v) => set(['trust', 'ratingSource'], v)}
                    placeholder="Google"
                    error={e('trust.ratingSource')}
                  />
                </div>
              </Section>
              <Section title="Credentials">
                <NumberField
                  label="Founded in"
                  min={1900}
                  max={2100}
                  value={s.trust.foundedYear}
                  onChange={(v) => set(['trust', 'foundedYear'], v === undefined ? undefined : Math.round(v))}
                  error={e('trust.foundedYear')}
                  className="max-w-48"
                />
                <TextField
                  label="Accreditations"
                  value={s.trust.accreditations.join(', ')}
                  onChange={(v) =>
                    set(
                      ['trust', 'accreditations'],
                      v
                        .split(',')
                        .map((x) => x.trim())
                        .filter(Boolean)
                        .slice(0, 12),
                    )
                  }
                  error={e('trust.accreditations')}
                  hint="Comma separated, e.g. F-Gas Registered, REFCOM, TrustMark."
                />
                {s.trust.accreditations.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {s.trust.accreditations.map((a) => (
                      <Badge key={a} tone="info">
                        {a}
                      </Badge>
                    ))}
                  </div>
                )}
              </Section>
            </TabsContent>

            <TabsContent value="social" className="mt-0 grid gap-5">
              <Section title="Social profiles" description="Shown as icons in the footer. Leave empty to hide.">
                {(['facebook', 'instagram', 'google', 'linkedin', 'tiktok', 'youtube'] as const).map((k) => (
                  <TextField
                    key={k}
                    label={k === 'google' ? 'Google Business profile' : k[0]!.toUpperCase() + k.slice(1)}
                    mono
                    value={s.social[k] ?? ''}
                    onChange={(v) => set(['social', k], v || undefined)}
                    error={e(`social.${k}`)}
                    placeholder="https://…"
                  />
                ))}
              </Section>
            </TabsContent>

            <TabsContent value="seo" className="mt-0 grid gap-5">
              <Section title="Defaults for every page">
                <TitleBuilder
                  value={s.seo.titleTemplate}
                  onChange={(v) => set(['seo', 'titleTemplate'], v)}
                  businessName={s.identity.name}
                  error={e('seo.titleTemplate')}
                />
                <TextField
                  label="Default description"
                  max={170}
                  ideal={[120, 160]}
                  value={s.seo.defaultDescription}
                  onChange={(v) => set(['seo', 'defaultDescription'], v)}
                  error={e('seo.defaultDescription')}
                />
                <TextField
                  label="Default social image"
                  mono
                  value={s.seo.defaultOgImage ?? ''}
                  onChange={(v) => set(['seo', 'defaultOgImage'], v || undefined)}
                  error={e('seo.defaultOgImage')}
                  placeholder="https://…"
                  hint="1200 × 630 px."
                />
              </Section>
              <Section title="Google">
                <Grid2>
                  <TextField
                    label="Search Console verification"
                    mono
                    max={100}
                    value={s.seo.googleSiteVerification}
                    onChange={(v) => set(['seo', 'googleSiteVerification'], v)}
                    error={e('seo.googleSiteVerification')}
                  />
                  <TextField
                    label="GA4 measurement ID"
                    mono
                    value={s.seo.ga4MeasurementId}
                    onChange={(v) => set(['seo', 'ga4MeasurementId'], v.toUpperCase())}
                    error={e('seo.ga4MeasurementId')}
                    placeholder="G-XXXXXXX"
                  />
                </Grid2>
              </Section>
            </TabsContent>

            <TabsContent value="announcement" className="mt-0 grid gap-5">
              <Section
                title="Announcement bar"
                description="A slim message across the top of every page: offers, holiday hours, heatwave availability."
              >
                <SwitchField
                  label="Show the announcement bar"
                  value={s.announcement.enabled}
                  onChange={(v) => set(['announcement', 'enabled'], v)}
                />
                <TextField
                  label="Message"
                  max={140}
                  value={s.announcement.text}
                  onChange={(v) => set(['announcement', 'text'], v)}
                  error={e('announcement.text')}
                  placeholder="Book before 30 June: free Wi-Fi control on every install"
                />
                <LinkPicker
                  label="When clicked, go to (optional)"
                  value={s.announcement.href ?? ''}
                  onChange={(v) => set(['announcement', 'href'], v || undefined)}
                  error={e('announcement.href')}
                  contact={{ email: s.contact.email, whatsapp: s.contact.whatsapp }}
                  allowPayment
                />
              </Section>
            </TabsContent>
            <TabsContent value="copy" className="mt-0 grid gap-5">
              <ContentTab s={s} set={set} errors={errors} />
            </TabsContent>
          </fieldset>
          <aside
            className="min-w-0 pb-24 xl:sticky xl:top-16 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto xl:pb-4 scrollbar-thin"
            aria-label="Preview"
          >
            <SitePreview s={s} tab={tab} />
          </aside>
        </div>
      </Tabs>
      <SaveBar
        dirty={dirty}
        canSave={canEdit}
        saving={save.isPending}
        errorCount={Object.keys(errors).length}
        onSave={() => save.mutate()}
        onReset={() => setData(structuredClone(original!))}
      />
    </>
  );
}
