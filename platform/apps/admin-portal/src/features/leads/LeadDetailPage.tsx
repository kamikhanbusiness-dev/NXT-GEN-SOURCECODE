import * as React from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { FilePlus2, Lock, Mail, Phone, Send } from 'lucide-react';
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
import { call, client } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { toastError } from '@/lib/toast-error';
import { dateOnly, dateTime, money, titleCase } from '@/lib/utils';
import { useTeam } from '../quotations/api';
import { JobStageBadge, PipelineSteps, pipelineStep, usePipelineRefresh } from '../pipeline/pipeline';

/** Statuses staff may set by hand (only while the lead has no quotation or booking). */
const MANUAL_STATUSES = ['new', 'contacted', 'qualified', 'lost', 'duplicate'] as const;

export function LeadDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const { can } = useAuth();
  const team = useTeam();
  const refresh = usePipelineRefresh();
  const lead = useQuery({
    queryKey: ['leads', id],
    queryFn: () => call(() => client.GET('/admin/v1/leads/{id}', { params: { path: { id } } })),
  });
  const [note, setNote] = React.useState('');
  const [status, setStatus] = React.useState('');
  const [lostReason, setLostReason] = React.useState('');

  const startQuote = useMutation({
    mutationFn: () =>
      call(() => client.POST('/admin/v1/leads/{id}/quotations', { params: { path: { id } }, body: {} })),
    onSuccess: (q) => {
      refresh();
      toast.success(`Quotation ${q.reference} started`, {
        description: 'Add the priced items, then send it to the customer.',
      });
      void navigate(`/quotations/${q.id}`);
    },
    onError: (e) => toastError(e, 'Could not start a quotation'),
  });
  const update = useMutation({
    mutationFn: (body: { version: number; status?: string; lostReason?: string; assignedTo?: string | null }) =>
      call(() => client.PATCH('/admin/v1/leads/{id}', { params: { path: { id } }, body: body as never })),
    onSuccess: () => {
      refresh();
      setStatus('');
      setLostReason('');
      toast.success('Lead updated');
    },
    onError: (e) => toastError(e, 'Could not update the lead'),
  });
  const addNote = useMutation({
    mutationFn: (body: string) =>
      call(() => client.POST('/admin/v1/leads/{id}/notes', { params: { path: { id } }, body: { body } })),
    onSuccess: () => {
      refresh();
      setNote('');
    },
    onError: toastError,
  });

  if (lead.isPending)
    return (
      <div className="grid gap-4">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-64" />
      </div>
    );
  if (lead.error)
    return (
      <Card>
        <ErrorState error={lead.error} onRetry={() => lead.refetch()} />
      </Card>
    );
  const l = lead.data!;
  const editable = can('editor');
  const quoteById = new Map(l.quotations.map((q) => [q.id, q]));

  return (
    <>
      <PageHeader
        title={l.fullName}
        description={`Lead from ${titleCase(l.source)} · ${dateTime(l.createdAt as unknown as string)} · ${l.submissionCount} enquir${l.submissionCount === 1 ? 'y' : 'ies'}`}
        actions={
          <>
            <StatusBadge status={l.status} className="self-center text-sm" />
            {l.statusAutomatic && (
              <Badge tone="neutral" title="Follows this lead's quotations and bookings">
                <Lock />
                Automatic
              </Badge>
            )}
            {editable && l.status !== 'duplicate' && (
              <Button onClick={() => startQuote.mutate()} disabled={startQuote.isPending}>
                <FilePlus2 />
                Start quotation
              </Button>
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid content-start gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>Pipeline</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-5">
              <PipelineSteps step={pipelineStep(l)} lost={l.status === 'lost'} />
              {l.status === 'lost' && l.lostReason && (
                <p className="text-sm text-muted-foreground">Lost: {l.lostReason}</p>
              )}

              <div>
                <p className="mb-2 text-sm font-medium">Quotations</p>
                {l.quotations.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    No quotation yet.
                    {editable && l.status !== 'duplicate'
                      ? ' Use “Start quotation” once you know what the customer needs.'
                      : ''}
                  </p>
                ) : (
                  <Table>
                    <THead>
                      <TR>
                        <TH>Reference</TH>
                        <TH>Status</TH>
                        <TH>Job</TH>
                        <TH className="text-right">Total</TH>
                      </TR>
                    </THead>
                    <TBody>
                      {l.quotations.map((q) => (
                        <TR key={q.id} className="cursor-pointer" onClick={() => void navigate(`/quotations/${q.id}`)}>
                          <TD>
                            <Link
                              to={`/quotations/${q.id}`}
                              className="font-mono text-xs text-primary hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              {q.reference}
                            </Link>
                            <span className="block text-xs text-muted-foreground">
                              {dateOnly(q.submittedAt as unknown as string)}
                            </span>
                          </TD>
                          <TD>
                            <StatusBadge status={q.status} />
                          </TD>
                          <TD>
                            {q.jobStage ? (
                              <JobStageBadge stage={q.jobStage} />
                            ) : (
                              <span className="text-muted-foreground">—</span>
                            )}
                          </TD>
                          <TD className="text-right tabular-nums">
                            {q.totalMinor ? money(q.totalMinor, q.currency) : '—'}
                          </TD>
                        </TR>
                      ))}
                    </TBody>
                  </Table>
                )}
              </div>

              <div>
                <p className="mb-2 text-sm font-medium">Jobs</p>
                {l.appointments.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No jobs booked. Book one from an accepted quotation.</p>
                ) : (
                  <ul className="grid gap-2">
                    {l.appointments.map((a) => {
                      const q = a.quotationId ? quoteById.get(a.quotationId) : undefined;
                      return (
                        <li
                          key={a.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm"
                        >
                          <span>
                            <span className="font-mono text-xs">{a.reference}</span>
                            <span className="block text-muted-foreground">
                              {dateTime(a.startsAt as unknown as string)}
                              {q && (
                                <>
                                  {' · for '}
                                  <Link to={`/quotations/${q.id}`} className="text-primary hover:underline">
                                    {q.reference}
                                  </Link>
                                </>
                              )}
                              {!a.quotationId && ' · booked directly'}
                            </span>
                          </span>
                          <StatusBadge status={a.status} />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </CardContent>
          </Card>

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
                    if (note.trim()) addNote.mutate(note.trim());
                  }}
                >
                  <Label htmlFor="lead-note" className="sr-only">
                    Add a note
                  </Label>
                  <Textarea
                    id="lead-note"
                    rows={2}
                    placeholder="Add a note (call summary, what they need…)"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                  />
                  <Button
                    type="submit"
                    size="sm"
                    className="justify-self-end"
                    disabled={!note.trim() || addNote.isPending}
                  >
                    <Send />
                    Add note
                  </Button>
                </form>
              )}
              <ol className="relative grid gap-4 border-l pl-5">
                {l.activity.length === 0 && <li className="text-sm text-muted-foreground">No activity yet.</li>}
                {l.activity.map((a) => (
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
              <CardTitle>Contact</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {l.phone && (
                <a
                  className="flex items-center gap-2 text-primary hover:underline"
                  href={`tel:${l.phoneE164 ?? l.phone}`}
                >
                  <Phone className="size-4" />
                  {l.phone}
                </a>
              )}
              {l.email && (
                <a className="flex items-center gap-2 text-primary hover:underline" href={`mailto:${l.email}`}>
                  <Mail className="size-4" />
                  {l.email}
                </a>
              )}
              {l.postcode && <p>{l.postcode}</p>}
              {l.message && (
                <blockquote className="mt-2 border-l-2 pl-3 italic text-muted-foreground">{l.message}</blockquote>
              )}
            </CardContent>
          </Card>

          {editable && (
            <Card>
              <CardHeader>
                <CardTitle>Manage</CardTitle>
              </CardHeader>
              <CardContent className="grid gap-4">
                {l.statusAutomatic ? (
                  <p className="text-sm text-muted-foreground">
                    The status follows this lead’s quotations and bookings. Move the quotation or job along and the lead
                    updates itself.
                  </p>
                ) : (
                  <form
                    className="grid gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!status) return;
                      update.mutate({
                        version: l.version,
                        status,
                        lostReason: status === 'lost' ? lostReason.trim() : undefined,
                      });
                    }}
                  >
                    <Label htmlFor="lead-status">Status</Label>
                    <NativeSelect
                      id="lead-status"
                      value={status || l.status}
                      onChange={(e) => setStatus(e.target.value)}
                    >
                      {MANUAL_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {titleCase(s)}
                        </option>
                      ))}
                    </NativeSelect>
                    {status === 'lost' && (
                      <Input
                        aria-label="Why was it lost?"
                        placeholder="Why was it lost?"
                        value={lostReason}
                        onChange={(e) => setLostReason(e.target.value)}
                      />
                    )}
                    <Button
                      type="submit"
                      size="sm"
                      className="justify-self-end"
                      disabled={
                        !status ||
                        status === l.status ||
                        (status === 'lost' && lostReason.trim().length < 3) ||
                        update.isPending
                      }
                    >
                      Save status
                    </Button>
                  </form>
                )}
                <div className="grid gap-1.5">
                  <Label htmlFor="lead-assignee">Assigned to</Label>
                  <NativeSelect
                    id="lead-assignee"
                    value={l.assignedTo ?? ''}
                    disabled={update.isPending}
                    onChange={(e) => update.mutate({ version: l.version, assignedTo: e.target.value || null })}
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
