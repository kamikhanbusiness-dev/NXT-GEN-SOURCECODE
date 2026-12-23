import * as React from 'react';
import { useNavigate, useParams } from 'react-router';
import { CalendarPlus, Clock3, Mail, MapPin, Paperclip, Phone, Trash2, XCircle } from 'lucide-react';
import type { FormSchema } from '@nxtgen/shared-types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { toastError } from '@/lib/toast-error';
import { call, client } from '@/lib/api';
import { dateTime, titleCase } from '@/lib/utils';
import { ActivityCard, RemarksDialog, ScheduleVisitDialog } from '../sales/shared';
import { VisitSummaryCard } from '../visits/VisitSummaryCard';
import { useQuotation, useQuotationMutations } from './api';
import { WebsiteQuoteDetails } from './WebsiteQuoteDetails';
import { AttributionCard } from '../sales/Attribution';

/** Renders stored answers with the labels of the form version the customer actually used. */
function Answers({ answers, schema }: { answers: Record<string, unknown>; schema: FormSchema | null }) {
  const fields =
    schema?.fields ??
    Object.keys(answers).map((k) => ({ key: k, label: titleCase(k), options: undefined, type: 'text' }));
  const fmt = (v: unknown, options?: { value: string; label: string }[]): string => {
    if (v === null || v === undefined || v === '') return '—';
    if (typeof v === 'boolean') return v ? 'Yes' : 'No';
    if (Array.isArray(v))
      return v.map((x) => (typeof x === 'object' ? (x as { name: string }).name : fmt(x, options))).join(', ');
    return options?.find((o) => o.value === v)?.label ?? String(v);
  };
  return (
    <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-2">
      {fields
        .filter((f) => f.key in answers && f.type !== 'file')
        .map((f) => (
          <div key={f.key} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{f.label}</dt>
            <dd className="text-sm break-words">{fmt(answers[f.key], f.options)}</dd>
          </div>
        ))}
    </dl>
  );
}

export function QuotationDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const q = useQuotation(id);
  const m = useQuotationMutations(id);
  const confirm = useConfirm();
  const [dialog, setDialog] = React.useState<'schedule' | 'reject' | null>(null);

  if (q.isPending)
    return (
      <div className="grid gap-4">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-64" />
      </div>
    );
  if (q.error)
    return (
      <Card>
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      </Card>
    );
  const d = q.data!;
  const reviewable = d.actions.length > 0;

  async function expire() {
    if (
      await confirm({
        title: 'Expire this quotation?',
        description: 'Use this when the customer stopped responding. It can’t be reopened.',
        confirmLabel: 'Expire',
      })
    )
      m.expire.mutate(d.version, { onError: toastError });
  }
  async function remove() {
    if (
      await confirm({
        title: 'Delete this quotation?',
        description: 'Only for spam or test submissions. Real requests should be rejected or expired instead.',
        confirmLabel: 'Delete',
        destructive: true,
      })
    )
      m.remove.mutate(d.version, { onSuccess: () => navigate('/quotations'), onError: toastError });
  }

  return (
    <>
      <PageHeader
        back={{ to: '/quotations', label: 'Quotations' }}
        title={d.customerName}
        description={`${d.reference} · received ${dateTime(d.submittedAt as unknown as string)}`}
        meta={<StatusBadge status={d.status} />}
        actions={
          reviewable && (
            <>
              <Button variant="ghost" size="sm" onClick={remove} aria-label="Delete (spam)">
                <Trash2 />
                Spam
              </Button>
              <Button variant="outline" onClick={expire} disabled={m.expire.isPending}>
                <Clock3 />
                Expire
              </Button>
              <Button variant="outline" onClick={() => setDialog('reject')}>
                <XCircle />
                Reject
              </Button>
              <Button onClick={() => setDialog('schedule')}>
                <CalendarPlus />
                Schedule visit
              </Button>
            </>
          )
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid min-w-0 content-start gap-6 lg:col-span-2">
          {d.status === 'rejected' && (
            <Card className="border-destructive/20">
              <CardContent className="pt-5 text-sm">
                <p className="font-medium">Rejected {dateTime(d.decidedAt as unknown as string)}</p>
                <p className="mt-1 whitespace-pre-line text-muted-foreground">{d.rejectionRemarks}</p>
              </CardContent>
            </Card>
          )}
          {d.source === 'website_quote' && <WebsiteQuoteDetails answers={d.answers} currency="GBP" notes={d.message} />}
          {d.source === 'form' && (
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>What they asked for</CardTitle>
                {d.formVersion && <Badge>Form v{d.formVersion.versionNo}</Badge>}
              </CardHeader>
              <CardContent>
                <Answers answers={d.answers} schema={(d.formVersion?.schema as FormSchema | undefined) ?? null} />
                {d.attachments.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-1.5 text-xs text-muted-foreground">Photos and files</p>
                    <ul className="flex flex-wrap gap-2">
                      {(d.attachments as { name: string; size: number }[]).map((a, i) => (
                        <li key={i}>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={async () => {
                              // Short-lived signed link, fetched on click so it never sits in the page.
                              try {
                                const r = await call(() =>
                                  client.GET('/admin/v1/quotations/{id}/attachments/{index}', {
                                    params: { path: { id, index: i } },
                                  }),
                                );
                                window.open(r.url, '_blank', 'noopener');
                              } catch (e) {
                                toastError(e, 'Could not open the file');
                              }
                            }}
                          >
                            <Paperclip />
                            {a.name} <span className="text-muted-foreground">({Math.ceil(a.size / 1024)} KB)</span>
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </CardContent>
            </Card>
          )}

          <ActivityCard
            items={d.activity}
            kinds={['note', 'call', 'email']}
            placeholder="Add a note or log a call while you review…"
            pending={m.activity.isPending}
            onAdd={(body, kind, done) => m.activity.mutate({ body, kind }, { onSuccess: done, onError: toastError })}
          />
        </div>

        <div className="grid content-start gap-6">
          <AttributionCard attribution={d.attribution} />
          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {d.phone && (
                <a
                  className="flex items-center gap-2 text-primary hover:underline"
                  href={`tel:${d.phoneE164 ?? d.phone}`}
                >
                  <Phone className="size-4" />
                  {d.phone}
                </a>
              )}
              {d.email && (
                <a
                  className="flex items-center gap-2 break-all text-primary hover:underline"
                  href={`mailto:${d.email}?subject=Your quotation request ${d.reference}`}
                >
                  <Mail className="size-4 shrink-0" />
                  {d.email}
                </a>
              )}
              {(d.addressLine || d.postcode) && (
                <p className="flex items-start gap-2">
                  <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                  {[d.addressLine, d.postcode].filter(Boolean).join(', ')}
                </p>
              )}
              {d.serviceName && <p className="text-muted-foreground">Service: {d.serviceName}</p>}
            </CardContent>
          </Card>

          {d.visit ? (
            <VisitSummaryCard visit={d.visit} />
          ) : (
            reviewable && (
              <Card>
                <CardHeader>
                  <CardTitle>Next step</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-2 text-sm text-muted-foreground">
                  <p>Call the customer if you need more detail, then schedule a visit, reject or expire the request.</p>
                  <Button className="mt-1" onClick={() => setDialog('schedule')}>
                    <CalendarPlus />
                    Schedule visit
                  </Button>
                </CardContent>
              </Card>
            )
          )}
        </div>
      </div>

      <ScheduleVisitDialog
        open={dialog === 'schedule'}
        onOpenChange={(o) => setDialog(o ? 'schedule' : null)}
        customerName={d.customerName}
        defaultAddress={d.addressLine}
        pending={m.schedule.isPending}
        onSubmit={(v) =>
          m.schedule.mutate(
            {
              version: d.version,
              dueDate: v.dueDate,
              dueTime: v.dueTime,
              assigneeId: v.assigneeId,
              brief: v.brief || undefined,
              addressLine: v.addressLine,
            },
            { onSuccess: () => setDialog(null), onError: toastError },
          )
        }
      />
      <RemarksDialog
        open={dialog === 'reject'}
        onOpenChange={(o) => setDialog(o ? 'reject' : null)}
        title="Reject this quotation?"
        description="It can’t be reopened. The remarks stay on the quotation."
        label="Remarks"
        confirmLabel="Reject"
        destructive
        pending={m.reject.isPending}
        onSubmit={(remarks) =>
          m.reject.mutate({ version: d.version, remarks }, { onSuccess: () => setDialog(null), onError: toastError })
        }
      />
    </>
  );
}
