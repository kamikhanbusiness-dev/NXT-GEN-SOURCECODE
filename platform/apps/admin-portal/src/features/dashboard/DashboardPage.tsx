import { Link } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowUpRight,
  CalendarCheck,
  FilePenLine,
  Calculator,
  FileText,
  HelpCircle,
  ImagePlus,
  PenLine,
  Settings2,
  Star,
  Users,
  Wrench,
} from 'lucide-react';
import { CMS_ENABLED } from '@/app/features';
import { format } from 'date-fns';
import { pagesApi } from '@/features/pages/api';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { call, client } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ago, cn } from '@/lib/utils';
import { dayHint, visitWhen } from '@/features/sales/shared';

interface Metrics {
  newQuotations: number;
  quotationsThisWeek: number;
  newLeads: number;
  leadsThisWeek: number;
  visitsToday: number;
  visitsOverdue: number;
  visitsNextWeek: number;
  pendingReviews: number;
  recentQuotations: {
    id: string;
    reference: string;
    customerName: string;
    status: string;
    postcode: string | null;
    submittedAt: string;
  }[];
  upcomingVisits: {
    id: string;
    reference: string;
    customerName: string;
    postcode: string | null;
    dueDate: string;
    dueTime: string | null;
    assigneeName: string | null;
    overdue: boolean;
  }[];
  trend: { day: string; quotations: number; leads: number }[];
}

const KPI_TONES = {
  primary: 'bg-primary/10 text-primary ring-primary/15',
  info: 'bg-brand-blue/10 text-brand-blue ring-brand-blue/15',
  success: 'bg-success/10 text-success ring-success/15',
  warning: 'bg-warning/10 text-warning ring-warning/15',
} as const;

function Kpi({
  label,
  value,
  sub,
  icon: Icon,
  to,
  tone = 'primary',
}: {
  label: string;
  value?: number;
  sub?: string;
  icon: React.ElementType;
  to: string;
  tone?: keyof typeof KPI_TONES;
}) {
  return (
    <Link to={to} className="group rounded-xl focus-visible:outline-2">
      <Card className="relative h-full overflow-hidden transition-[border-color,box-shadow,transform] duration-200 group-hover:-translate-y-0.5 group-hover:border-foreground/12 group-hover:shadow-raised">
        <CardContent className="flex items-start justify-between gap-3 p-4 sm:p-5">
          <div className="min-w-0">
            <p className="text-[12px] font-medium text-muted-foreground">{label}</p>
            {value === undefined ? (
              <Skeleton className="mt-2 h-7 w-12" />
            ) : (
              <p className="mt-1.5 animate-in text-[26px] leading-none font-semibold tracking-[-0.03em] tabular-nums">
                {value}
              </p>
            )}
            {sub && <p className="mt-1.5 text-[11.5px] text-muted-foreground">{sub}</p>}
          </div>
          <div
            className={`grid size-9 shrink-0 place-items-center rounded-lg ring-1 transition-transform duration-200 group-hover:scale-105 ${KPI_TONES[tone]}`}
          >
            <Icon className="size-4" aria-hidden />
          </div>
        </CardContent>
        <ArrowUpRight
          className="absolute right-3 bottom-3 size-3.5 translate-y-1 text-muted-foreground opacity-0 transition-all duration-200 group-hover:translate-y-0 group-hover:opacity-100"
          aria-hidden
        />
      </Card>
    </Link>
  );
}

/** Accessible 30-day bar sparkline (data also exposed as a visually hidden table). */
function Trend({ data }: { data: Metrics['trend'] }) {
  const max = Math.max(1, ...data.map((d) => d.quotations + d.leads));
  return (
    <figure>
      <div className="flex h-32 items-end gap-[3px]" aria-hidden>
        {data.map((d) => (
          <div
            key={d.day}
            className="group/bar flex h-full flex-1 origin-bottom animate-fade-up flex-col justify-end gap-px"
            title={`${d.day}: ${d.quotations} quotations, ${d.leads} leads`}
          >
            <div
              className="rounded-t-[3px] bg-brand-blue/45 transition-[height] duration-500 ease-out group-hover/bar:bg-brand-blue/70"
              style={{ height: `${(d.leads / max) * 100}%` }}
            />
            <div
              className="rounded-b-[2px] bg-primary transition-[height] duration-500 ease-out group-hover/bar:brightness-110"
              style={{ height: `${(d.quotations / max) * 100}%` }}
            />
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-primary" />
          Quotations
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2.5 rounded-sm bg-brand-blue/45" />
          Leads
        </span>
      </figcaption>
      {/* Tables ignore sr-only's 1px height (they grow to fit rows), so the wrapper does the hiding. */}
      <div className="sr-only">
        <table>
          <caption>Daily quotations and leads, last 30 days</caption>
          <tbody>
            {data.map((d) => (
              <tr key={d.day}>
                <td>{d.day}</td>
                <td>{d.quotations}</td>
                <td>{d.leads}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </figure>
  );
}

export function DashboardPage() {
  const { me, can } = useAuth();
  // Sales figures are for owners; other roles see website and reviews only.
  const owner = can('admin');
  const q = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => call(() => client.GET('/admin/v1/dashboard')) as unknown as Promise<Metrics>,
    refetchInterval: 60_000,
  });
  const m = q.data;
  const pages = useQuery({ queryKey: ['pages'], queryFn: pagesApi.list, staleTime: 60_000, enabled: CMS_ENABLED });
  const changed = pages.data?.filter((p) => p.status === 'changed') ?? [];
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const shortcuts = CMS_ENABLED
    ? [
        { to: '/pages', label: 'Edit website pages', icon: FilePenLine },
        { to: '/posts/new', label: 'Write an article', icon: PenLine },
        { to: '/quote-estimator', label: 'Quote form & prices', icon: Calculator },
        { to: '/media?upload=1', label: 'Upload photos', icon: ImagePlus },
      ]
    : [
        ...(can('admin') ? [{ to: '/settings', label: 'Site settings', icon: Settings2 }] : []),
        ...(owner ? [{ to: '/quote-estimator', label: 'Quote form & prices', icon: Calculator }] : []),
        { to: '/services', label: 'Services', icon: Wrench },
        { to: '/faqs', label: 'FAQs', icon: HelpCircle },
      ];

  return (
    <>
      <PageHeader
        title={`${greeting}, ${me?.fullName.split(' ')[0] ?? ''}`}
        description={`${format(new Date(), 'EEEE d MMMM')} · here is what needs your attention.`}
      />
      {q.error ? (
        <Card>
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        </Card>
      ) : (
        <div className="stagger grid gap-4 sm:gap-5">
          <div className="stagger grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
            {owner && (
              <>
                <Kpi
                  label="Quotations to review"
                  value={m?.newQuotations}
                  sub={m && `${m.quotationsThisWeek} received in the last 7 days`}
                  icon={FileText}
                  to="/quotations"
                />
                <Kpi
                  label="New leads"
                  value={m?.newLeads}
                  sub={m && `${m.leadsThisWeek} in the last 7 days`}
                  icon={Users}
                  tone="info"
                  to="/leads"
                />
                <Kpi
                  label="Visits today"
                  value={m?.visitsToday}
                  sub={m && (m.visitsOverdue ? `${m.visitsOverdue} overdue` : `${m.visitsNextWeek} more this week`)}
                  icon={CalendarCheck}
                  tone="success"
                  to={m?.visitsOverdue ? '/visits?tab=overdue' : '/visits'}
                />
              </>
            )}
            <Kpi
              label="Reviews to moderate"
              value={m?.pendingReviews}
              icon={Star}
              tone="warning"
              to="/reviews?status=pending"
            />
          </div>
          <Card>
            <CardContent className="grid gap-4 p-4 md:grid-cols-[1fr_auto] md:items-center">
              <div className="flex min-w-0 items-center gap-3">
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-lg ${changed.length ? 'bg-warning/10 text-warning' : 'bg-success/10 text-success'}`}
                >
                  <FilePenLine className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-[13.5px] font-medium">Website</p>
                  <p className="truncate text-[13px] text-muted-foreground">
                    {!CMS_ENABLED
                      ? 'Changes you save here go live on the website within seconds.'
                      : pages.isPending
                        ? 'Checking pages…'
                        : changed.length
                          ? `${changed.map((p) => p.title).join(', ')} ${changed.length === 1 ? 'has' : 'have'} unpublished changes`
                          : 'Everything is published and live.'}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                {shortcuts.map((x) => (
                  <Link
                    key={x.to}
                    to={x.to}
                    className="group inline-flex h-7.5 items-center gap-1.5 rounded-lg border bg-card px-2.5 text-[12px] font-medium shadow-card transition-all hover:-translate-y-px hover:border-foreground/15 hover:shadow-raised"
                  >
                    <x.icon className="size-3.5 text-muted-foreground group-hover:text-primary" />
                    {x.label}
                  </Link>
                ))}
                <a
                  href={import.meta.env.VITE_LANDING_URL ?? '#'}
                  target="_blank"
                  rel="noreferrer"
                  className="group inline-flex h-7.5 items-center gap-1 rounded-lg px-2 text-[12px] font-medium text-primary hover:underline"
                >
                  Open site
                  <ArrowUpRight className="size-3.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </a>
              </div>
            </CardContent>
          </Card>
          {owner && (
            <>
              <div className="grid gap-4 sm:gap-5 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                  <CardHeader>
                    <CardTitle>Enquiries, last 30 days</CardTitle>
                  </CardHeader>
                  <CardContent>{m ? <Trend data={m.trend} /> : <Skeleton className="h-32" />}</CardContent>
                </Card>
                <Card>
                  <CardHeader className="flex-row items-center justify-between">
                    <CardTitle>Visits this week</CardTitle>
                    <Link to="/visits" className="text-xs text-primary hover:underline">
                      All visits
                    </Link>
                  </CardHeader>
                  <CardContent className="p-0 pb-2">
                    {!m ? (
                      <div className="space-y-2 p-5">
                        <Skeleton className="h-10" />
                      </div>
                    ) : m.upcomingVisits.length === 0 ? (
                      <EmptyState
                        title="Nothing scheduled"
                        icon={CalendarCheck}
                        description="Schedule visits from quotations and leads."
                      />
                    ) : (
                      <ul className="divide-y">
                        {m.upcomingVisits.map((v) => (
                          <li key={v.id}>
                            <Link
                              to={`/visits/${v.id}`}
                              className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-accent/60 sm:px-5"
                            >
                              <div className="min-w-0">
                                <p className="truncate font-medium">{v.customerName}</p>
                                <p className="truncate text-xs text-muted-foreground">
                                  {[v.assigneeName, v.postcode].filter(Boolean).join(' · ')}
                                </p>
                              </div>
                              <p
                                className={cn(
                                  'shrink-0 text-right text-xs tabular-nums',
                                  v.overdue ? 'font-medium text-destructive' : 'text-muted-foreground',
                                )}
                              >
                                {v.overdue ? 'Overdue' : (dayHint(v.dueDate) ?? visitWhen(v.dueDate, null))}
                                {v.dueTime && <span className="block">{v.dueTime}</span>}
                              </p>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </CardContent>
                </Card>
              </div>
              <Card>
                <CardHeader>
                  <CardTitle>Latest quotations</CardTitle>
                </CardHeader>
                <CardContent className="p-0 pb-2">
                  {!m ? (
                    <div className="space-y-2 p-5">
                      <Skeleton className="h-10" />
                      <Skeleton className="h-10" />
                    </div>
                  ) : m.recentQuotations.length === 0 ? (
                    <EmptyState
                      title="No quotations yet"
                      description="They appear here as soon as the website’s quotation form is used."
                    />
                  ) : (
                    <ul className="divide-y">
                      {m.recentQuotations.map((r) => (
                        <li key={r.id}>
                          <Link
                            to={`/quotations/${r.id}`}
                            className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-accent/60 sm:px-5"
                          >
                            <div className="min-w-0">
                              <p className="truncate font-medium">{r.customerName}</p>
                              <p className="text-xs text-muted-foreground">
                                {[r.reference, r.postcode, ago(r.submittedAt)].filter(Boolean).join(' · ')}
                              </p>
                            </div>
                            <StatusBadge status={r.status} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </div>
      )}
    </>
  );
}
