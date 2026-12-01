import * as React from 'react';
import { Link, useParams } from 'react-router';
import { FileDown, Mail, MessageSquare, Paperclip, Phone, RefreshCcw, Send } from 'lucide-react';
import type { FormSchema, QuotationStatus } from '@nxtgen/shared-types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { toastError } from '@/lib/toast-error';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { call, client, download } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { dateOnly, dateTime, money, titleCase } from '@/lib/utils';
import { useQuotation, useQuotationMutations, useTeam } from './api';
import { ChannelBadge } from './channel';
import { WebsiteQuoteDetails } from './WebsiteQuoteDetails';
import { JobStageBadge, QuotationJobCard } from '../pipeline/pipeline';

const ACTION_LABEL: Partial<Record<QuotationStatus, string>> = {
  in_review: 'Start review',
  quoted: 'Mark as quoted',
  accepted: 'Customer accepted',
  rejected: 'Reject',
  expired: 'Expire',
  new: 'Back to new',
};

/** Renders stored answers with the labels of the form version the customer actually used. */
function Answers({ answers, schema }: { answers: Record<string, unknown>; schema: FormSchema | null }) {
  const fields =
    schema?.fields ?? Object.keys(answers).map((k) => ({ key: k, label: titleCase(k), options: undefined }));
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
        .filter((f) => f.key in answers)
        .map((f) => (
          <div key={f.key}>
            <dt className="text-xs text-muted-foreground">{f.label}</dt>
            <dd className="text-sm">{fmt(answers[f.key], f.options)}</dd>
          </div>
        ))}
    </dl>
  );
}

export function QuotationDetailPage() {
  const { id = '' } = useParams();
  const q = useQuotation(id);
  const team = useTeam();
  const m = useQuotationMutations(id);
  const { can } = useAuth();
  const confirm = useConfirm();
  const [note, setNote] = React.useState('');
  const [validUntil, setValidUntil] = React.useState('');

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
  const editable = can('editor');

  async function move(status: QuotationStatus) {
    if (
      status === 'rejected' &&
      !(await confirm({ title: 'Reject this quotation?', destructive: true, confirmLabel: 'Reject' }))
    )
      return;
    m.status.mutate(
      { status, version: d.version, validUntil: status === 'quoted' && validUntil ? validUntil : undefined },
      { onError: toastError },
    );
  }

  async function pdf() {
    try {
      window.open(URL.createObjectURL(await download(`/admin/v1/quotations/${id}/pdf`)), '_blank', 'noopener');
    } catch (e) {
      toastError(e, 'Could not create the PDF');
    }
  }

  return (
    <>
      <PageHeader
        title={d.customerName}
        description={`${d.reference} · received ${dateTime(d.submittedAt as unknown as string)}`}
        actions={
          <>
            <ChannelBadge channel={d.channel} />
            <StatusBadge status={d.status} className="self-center text-sm" />
            <JobStageBadge stage={d.jobStage} />
            <Button variant="outline" onClick={pdf}>
              <FileDown />
              PDF
            </Button>
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid content-start gap-6 lg:col-span-2">
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Pricing</CardTitle>
              {can('admin') &&
                d.channel !== 'website_quote' &&
                d.items.length > 0 &&
                ['new', 'in_review'].includes(d.status) && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={async () => {
                      if (
                        await confirm({
                          title: 'Re-price at today’s prices?',
                          description: 'The customer’s original price snapshot is kept in the activity log.',
                          confirmLabel: 'Re-price',
                        })
                      )
                        m.reprice.mutate(d.version, { onError: toastError });
                    }}
                  >
                    <RefreshCcw />
                    Re-price
                  </Button>
                )}
            </CardHeader>
            <CardContent className="p-0">
              {d.items.length === 0 ? (
                <p className="px-5 pb-5 text-sm text-muted-foreground">
                  No priced items. The customer did not pick a priced service.
                </p>
              ) : (
                <Table>
                  <THead>
                    <TR>
                      <TH>Item</TH>
                      <TH>Qty</TH>
                      <TH>Unit</TH>
                      <TH>Discount</TH>
                      <TH className="text-right">Total</TH>
                    </TR>
                  </THead>
                  <TBody>
                    {d.items.map((it) => {
                      const snap = it.snapshot as {
                        calculatedAt?: string;
                        range?: [number, number];
                        source?: string;
                        discount?: { applied: { name: string }[] };
                      };
                      return (
                        <TR key={it.id}>
                          <TD>
                            <p className="font-medium">{it.description}</p>
                            <p className="text-xs text-muted-foreground">
                              {snap.range
                                ? `Online estimate ${money(snap.range[0] * 100, d.currency)} – ${money(snap.range[1] * 100, d.currency)}`
                                : snap.source === 'quote_estimator'
                                  ? 'From the online estimate'
                                  : `Price as of ${dateTime(snap.calculatedAt)}`}
                            </p>
                          </TD>
                          <TD className="tabular-nums">{it.quantity}</TD>
                          <TD className="tabular-nums">{money(it.unitAmountMinor, d.currency)}</TD>
                          <TD>
                            {it.discountMinor ? (
                              <span title={snap.discount?.applied.map((a) => a.name).join(', ')}>
                                −{money(it.discountMinor, d.currency)}
                              </span>
                            ) : (
                              '—'
                            )}
                          </TD>
                          <TD className="text-right font-medium tabular-nums">
                            {money(it.lineTotalMinor, d.currency)}
                          </TD>
                        </TR>
                      );
                    })}
                    <TR className="hover:bg-transparent">
                      <TD colSpan={4} className="text-right font-semibold">
                        Total
                      </TD>
                      <TD className="text-right font-display text-lg font-bold tabular-nums">
                        {money(d.totalMinor, d.currency)}
                      </TD>
                    </TR>
                  </TBody>
                </Table>
              )}
            </CardContent>
          </Card>

          {d.channel === 'website_quote' && (
            <WebsiteQuoteDetails answers={d.answers} currency={d.currency} notes={d.message} />
          )}
          {d.channel !== 'website_quote' && (
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>Answers</CardTitle>
                {d.formVersion && <Badge>Form v{d.formVersion.versionNo}</Badge>}
              </CardHeader>
              <CardContent>
                <Answers answers={d.answers} schema={(d.formVersion?.schema as FormSchema | undefined) ?? null} />
                {d.attachments.length > 0 && (
                  <div className="mt-4">
                    <p className="mb-1.5 text-xs text-muted-foreground">Uploads</p>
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
                {d.message && (
                  <blockquote className="mt-4 border-l-2 pl-3 text-sm italic text-muted-foreground">
                    {d.message}
                  </blockquote>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Activity</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-4">
              {editable && (
                <form
                  className="grid gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (note.trim())
                      m.note.mutate({ body: note.trim() }, { onSuccess: () => setNote(''), onError: toastError });
                  }}
                >
                  <Label htmlFor="note" className="sr-only">
                    Add a note
                  </Label>
                  <Textarea
                    id="note"
                    rows={2}
                    placeholder="Add a note (call summary, survey findings…)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    className="justify-self-end"
                    disabled={!note.trim() || m.note.isPending}
                  >
                    <Send />
                    Add note
                  </Button>
                </form>
              )}
              <ol className="relative grid gap-4 border-l pl-5">
                {d.activity.length === 0 && <li className="text-sm text-muted-foreground">No activity yet.</li>}
                {d.activity.map((a) => (
                  <li key={a.id} className="relative">
                    <span
                      className="absolute -left-[25px] top-1 grid size-3 place-items-center rounded-full border-2 border-card bg-ring"
                      aria-hidden
                    />
                    <p className="text-sm">{a.body}</p>
                    <p className="text-xs text-muted-foreground">
                      {titleCase(a.kind)} · {a.authorName ?? 'System'} · {dateTime(a.createdAt as unknown as string)}
                    </p>
                  </li>
                ))}
              </ol>
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Customer</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {d.email && (
                <a
                  className="flex items-center gap-2 text-primary hover:underline"
                  href={`mailto:${d.email}?subject=Your quote ${d.reference}`}
                >
                  <Mail className="size-4" />
                  {d.email}
                </a>
              )}
              {d.phone && (
                <a className="flex items-center gap-2 text-primary hover:underline" href={`tel:${d.phone}`}>
                  <Phone className="size-4" />
                  {d.phone}
                </a>
              )}
              {d.postcode && <p>{d.postcode}</p>}
              {d.lead && (
                <Link
                  to={`/leads/${d.lead.id}`}
                  className="mt-2 flex items-center gap-2 text-xs text-muted-foreground hover:text-foreground"
                >
                  <MessageSquare className="size-3.5" />
                  Open lead · {titleCase(d.lead.status)} · score {d.lead.score}
                </Link>
              )}
            </CardContent>
          </Card>

          <QuotationJobCard quotation={d} editable={editable} />

          {editable && (
            <Card>
              <CardHeader>
                <CardTitle>Workflow</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-3">
                {d.nextStatuses.includes('quoted') && (
                  <div className="grid gap-1.5">
                    <Label htmlFor="validUntil">Quote valid until</Label>
                    <Input
                      id="validUntil"
                      type="date"
                      value={validUntil}
                      onChange={(e) => setValidUntil(e.target.value)}
                    />
                    <p className="text-xs text-muted-foreground">Empty = default validity period</p>
                  </div>
                )}
                {d.nextStatuses.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    {d.status === 'accepted'
                      ? 'The customer accepted. The job is managed in the Job card.'
                      : 'This quotation is closed.'}
                  </p>
                )}
                <div className="flex flex-wrap gap-2">
                  {d.nextStatuses.map((s) => (
                    <Button
                      key={s}
                      size="sm"
                      variant={s === 'rejected' || s === 'expired' ? 'outline' : 'default'}
                      disabled={m.status.isPending}
                      onClick={() => move(s)}
                    >
                      {ACTION_LABEL[s] ?? titleCase(s)}
                    </Button>
                  ))}
                </div>
                {d.validUntil && <p className="text-xs text-muted-foreground">Valid until {dateOnly(d.validUntil)}</p>}
                <div className="mt-2 grid gap-1.5">
                  <Label htmlFor="assignee">Assigned to</Label>
                  <NativeSelect
                    id="assignee"
                    value={d.assignedTo ?? ''}
                    disabled={m.assign.isPending}
                    onChange={(e) =>
                      m.assign.mutate(
                        { assignedTo: e.target.value || null, version: d.version },
                        { onError: toastError },
                      )
                    }
                  >
                    <option value="">Unassigned</option>
                    {team.data
                      ?.filter((u) => u.isActive)
                      .map((u) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName}
                        </option>
                      ))}
                  </NativeSelect>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </>
  );
}
