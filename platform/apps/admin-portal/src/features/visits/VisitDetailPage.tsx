import * as React from 'react';
import { Link, useParams } from 'react-router';
import { CheckCircle2, ClipboardList, Mail, MapPin, Navigation, Pencil, Phone, User, Wrench } from 'lucide-react';
import { businessToday } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Textarea } from '@/components/ui/textarea';
import { ErrorState } from '@/components/common/ErrorState';
import { FormRow } from '@/components/common/FormRow';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useAuth } from '@/lib/auth';
import { toastError } from '@/lib/toast-error';
import { dateTime } from '@/lib/utils';
import { ActivityCard, RemarksDialog, dayHint, useAssignees, visitWhen } from '../sales/shared';
import { useVisit, useVisitMutations, type VisitDetail } from './api';
import { OutcomeCard } from './Outcome';

const mapsUrl = (v: Pick<VisitDetail, 'addressLine' | 'postcode'>) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.addressLine, v.postcode].filter(Boolean).join(', '))}`;

export function VisitDetailPage() {
  const { id = '' } = useParams();
  const { can } = useAuth();
  const owner = can('admin');
  const visit = useVisit(id);
  const m = useVisitMutations(id);
  const [dialog, setDialog] = React.useState<'done' | 'edit' | null>(null);

  if (visit.isPending)
    return (
      <div className="grid gap-4">
        <Skeleton className="h-8 w-72" />
        <Skeleton className="h-64" />
      </div>
    );
  if (visit.error)
    return (
      <Card>
        <ErrorState error={visit.error} onRetry={() => visit.refetch()} />
      </Card>
    );
  const v = visit.data!;
  const hint = v.status === 'scheduled' ? dayHint(v.dueDate) : null;
  const where = [v.addressLine, v.postcode].filter(Boolean).join(', ');

  return (
    <>
      <PageHeader
        back={{ to: '/visits', label: owner ? 'Visits' : 'My visits' }}
        title={v.customerName}
        description={`${v.reference}${hint ? ` · ${hint}` : ''}`}
        meta={<StatusBadge status={v.overdue ? 'overdue' : v.status} />}
        actions={
          <>
            {v.canEdit && (
              <Button variant="outline" onClick={() => setDialog('edit')}>
                <Pencil />
                Reschedule or edit
              </Button>
            )}
            {v.canComplete && (
              <Button onClick={() => setDialog('done')}>
                <CheckCircle2 />
                Mark done
              </Button>
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="grid min-w-0 content-start gap-6 lg:col-span-2">
          <Card>
            <CardHeader>
              <CardTitle>{visitWhen(v.dueDate, v.dueTime)}</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 text-sm">
              <p className="flex items-center gap-2">
                <User className="size-4 text-muted-foreground" />
                {v.assigneeName ?? 'Assigned'}
              </p>
              {where && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <p className="flex items-start gap-2">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                    {where}
                  </p>
                  <Button asChild variant="outline" size="sm">
                    <a href={mapsUrl(v)} target="_blank" rel="noreferrer">
                      <Navigation />
                      Directions
                    </a>
                  </Button>
                </div>
              )}
              {v.phone && (
                <a className="flex items-center gap-2 text-primary hover:underline" href={`tel:${v.phone}`}>
                  <Phone className="size-4" />
                  {v.phone}
                </a>
              )}
              {v.email && (
                <a
                  className="flex items-center gap-2 break-all text-primary hover:underline"
                  href={`mailto:${v.email}`}
                >
                  <Mail className="size-4 shrink-0" />
                  {v.email}
                </a>
              )}
              {v.serviceLabel && (
                <p className="flex items-center gap-2">
                  <Wrench className="size-4 text-muted-foreground" />
                  {v.serviceLabel}
                </p>
              )}
              {v.brief && (
                <div className="mt-1 rounded-lg bg-muted/60 p-3">
                  <p className="mb-1 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                    <ClipboardList className="size-3.5" />
                    Brief
                  </p>
                  <p className="whitespace-pre-line">{v.brief}</p>
                </div>
              )}
            </CardContent>
          </Card>

          {v.status === 'done' && (
            <Card className="border-success/25">
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-success" />
                  Done {dateTime(v.completedAt as unknown as string)}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <p className="whitespace-pre-line text-sm">{v.completionRemarks}</p>
              </CardContent>
            </Card>
          )}

          <ActivityCard
            items={v.activity}
            kinds={owner ? ['note', 'call', 'email'] : ['note']}
            placeholder={owner ? 'Add a note…' : 'Add a note (running late, access problems…)'}
            pending={m.note.isPending}
            onAdd={(body, kind, done) => m.note.mutate({ body, kind }, { onSuccess: done, onError: toastError })}
          />
        </div>

        <div className="grid content-start gap-6">
          {v.canRecordOutcome && (
            <OutcomeCard
              visit={v}
              pending={m.outcome.isPending}
              onSave={(body, done) => m.outcome.mutate(body, { onSuccess: done, onError: toastError })}
            />
          )}
          {v.source && (
            <Card>
              <CardHeader>
                <CardTitle>Scheduled from</CardTitle>
              </CardHeader>
              <CardContent className="text-sm">
                <Link
                  className="text-primary hover:underline"
                  to={v.source.type === 'quotation' ? `/quotations/${v.source.id}` : `/leads/${v.source.id}`}
                >
                  {v.source.type === 'quotation' ? 'Quotation' : 'Lead'} {v.source.reference}
                </Link>
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <RemarksDialog
        open={dialog === 'done'}
        onOpenChange={(o) => setDialog(o ? 'done' : null)}
        title="Mark this visit done?"
        description="Say what you found or did. The owner sees it on the quotation or lead."
        label="Remarks"
        confirmLabel="Mark done"
        pending={m.complete.isPending}
        onSubmit={(remarks) =>
          m.complete.mutate({ version: v.version, remarks }, { onSuccess: () => setDialog(null), onError: toastError })
        }
      />
      {owner && v.canEdit && (
        <EditVisitDialog
          open={dialog === 'edit'}
          onOpenChange={(o) => setDialog(o ? 'edit' : null)}
          visit={v}
          pending={m.update.isPending}
          onSubmit={(body) => m.update.mutate(body, { onSuccess: () => setDialog(null), onError: toastError })}
        />
      )}
    </>
  );
}

/** Owner: reschedule, reassign, or correct the details copied onto the visit. */
function EditVisitDialog({
  open,
  onOpenChange,
  visit,
  pending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  visit: VisitDetail;
  pending: boolean;
  onSubmit: (body: Parameters<ReturnType<typeof useVisitMutations>['update']['mutate']>[0]) => void;
}) {
  const assignees = useAssignees(open);
  const initial = React.useMemo(
    () => ({
      dueDate: visit.dueDate,
      dueTime: visit.dueTime ?? '',
      assigneeId: visit.assignedTo,
      brief: visit.brief,
      addressLine: visit.addressLine,
      postcode: visit.postcode ?? '',
      phone: visit.phone ?? '',
    }),
    [visit],
  );
  const [f, setF] = React.useState(initial);
  const [error, setError] = React.useState<string>();
  React.useEffect(() => {
    if (open) {
      setF(initial);
      setError(undefined);
    }
  }, [open, initial]);
  const today = businessToday();
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (f.dueDate !== visit.dueDate && f.dueDate < today) return setError('The date can’t be in the past');
    onSubmit({
      version: visit.version,
      dueDate: f.dueDate !== visit.dueDate ? f.dueDate : undefined,
      dueTime: f.dueTime !== (visit.dueTime ?? '') ? f.dueTime || null : undefined,
      assigneeId: f.assigneeId !== visit.assignedTo ? f.assigneeId : undefined,
      brief: f.brief !== visit.brief ? f.brief : undefined,
      addressLine: f.addressLine !== visit.addressLine ? f.addressLine : undefined,
      postcode: f.postcode !== (visit.postcode ?? '') ? f.postcode : undefined,
      phone: f.phone !== (visit.phone ?? '') ? f.phone : undefined,
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Reschedule or edit"
        description="A new date or person is emailed to whoever is doing the visit."
      >
        <form className="mt-4 grid gap-4" onSubmit={submit} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormRow label="Date" htmlFor="ev-date" error={error}>
              <Input id="ev-date" type="date" min={today} value={f.dueDate} onChange={set('dueDate')} />
            </FormRow>
            <FormRow label="Time (optional)" htmlFor="ev-time">
              <Input id="ev-time" type="time" step={900} value={f.dueTime} onChange={set('dueTime')} />
            </FormRow>
          </div>
          <FormRow label="Assigned to" htmlFor="ev-assignee">
            <NativeSelect id="ev-assignee" value={f.assigneeId} onChange={set('assigneeId')}>
              {!assignees.data?.some((a) => a.id === visit.assignedTo) && (
                <option value={visit.assignedTo}>{visit.assigneeName ?? 'Current assignee'}</option>
              )}
              {(assignees.data ?? []).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.roleKey === 'worker' ? a.fullName : `${a.fullName} (owner)`}
                </option>
              ))}
            </NativeSelect>
          </FormRow>
          <div className="grid gap-4 sm:grid-cols-3">
            <FormRow label="Address" htmlFor="ev-address" className="sm:col-span-2">
              <Input id="ev-address" maxLength={300} value={f.addressLine} onChange={set('addressLine')} />
            </FormRow>
            <FormRow label="Postcode" htmlFor="ev-postcode">
              <Input id="ev-postcode" maxLength={10} value={f.postcode} onChange={set('postcode')} />
            </FormRow>
          </div>
          <FormRow label="Phone" htmlFor="ev-phone">
            <Input id="ev-phone" type="tel" maxLength={30} value={f.phone} onChange={set('phone')} />
          </FormRow>
          <FormRow label="Brief" htmlFor="ev-brief">
            <Textarea id="ev-brief" rows={3} maxLength={4000} value={f.brief} onChange={set('brief')} />
          </FormRow>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              Save
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
