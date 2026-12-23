import * as React from 'react';
import { useNavigate, useParams } from 'react-router';
import { CalendarPlus, Check, Mail, MapPin, Pencil, Phone, ThumbsDown, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/common/ErrorState';
import { FormRow } from '@/components/common/FormRow';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { toastError } from '@/lib/toast-error';
import { dateTime } from '@/lib/utils';
import { ActivityCard, RemarksDialog, ScheduleVisitDialog } from '../sales/shared';
import { VisitSummaryCard } from '../visits/VisitSummaryCard';
import { useLead, useLeadMutations, type LeadDetail } from './api';
import { SourceBadge } from './LeadsPage';
import { AttributionCard } from '../sales/Attribution';

type DialogName = 'schedule' | 'contacted' | 'not_interested' | 'edit' | null;

export function LeadDetailPage() {
  const { id = '' } = useParams();
  const navigate = useNavigate();
  const lead = useLead(id);
  const m = useLeadMutations(id);
  const confirm = useConfirm();
  const [dialog, setDialog] = React.useState<DialogName>(null);
  const close = () => setDialog(null);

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
  const can = (s: string) => (l.nextStatuses as string[]).includes(s);
  const open = l.status === 'new' || l.status === 'contacted';

  return (
    <>
      <PageHeader
        back={{ to: '/leads', label: 'Leads' }}
        title={l.fullName}
        description={`${l.reference} · ${dateTime(l.createdAt as unknown as string)}${
          l.submissionCount > 1 ? ` · enquired ${l.submissionCount} times` : ''
        }`}
        meta={
          <span className="flex flex-wrap items-center gap-1.5">
            <StatusBadge status={l.status} />
            <SourceBadge source={l.source} />
          </span>
        }
        actions={
          open && (
            <>
              {l.status === 'new' && (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label="Delete (spam)"
                  onClick={async () => {
                    if (
                      await confirm({
                        title: 'Delete this lead?',
                        description: 'Only for spam or tests. Real enquiries should be marked not interested.',
                        confirmLabel: 'Delete',
                        destructive: true,
                      })
                    )
                      m.remove.mutate(l.version, { onSuccess: () => navigate('/leads'), onError: toastError });
                  }}
                >
                  <Trash2 />
                  Spam
                </Button>
              )}
              {can('not_interested') && (
                <Button variant="outline" onClick={() => setDialog('not_interested')}>
                  <ThumbsDown />
                  Not interested
                </Button>
              )}
              {can('contacted') && (
                <Button variant="outline" onClick={() => setDialog('contacted')}>
                  <Check />
                  Mark contacted
                </Button>
              )}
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
          {l.status === 'not_interested' && (
            <Card>
              <CardContent className="pt-5 text-sm">
                <p className="font-medium">
                  Not interested{l.closedAt ? ` · ${dateTime(l.closedAt as unknown as string)}` : ''}
                </p>
                {l.notInterestedReason && <p className="mt-1 text-muted-foreground">{l.notInterestedReason}</p>}
              </CardContent>
            </Card>
          )}
          <Card>
            <CardHeader>
              <CardTitle>Their message</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-2 text-sm">
              {(l.serviceName || l.serviceLabel) && (
                <p className="text-muted-foreground">About: {l.serviceName ?? l.serviceLabel}</p>
              )}
              <p className="whitespace-pre-line">
                {l.message || <span className="text-muted-foreground">No message.</span>}
              </p>
            </CardContent>
          </Card>
          <ActivityCard
            items={l.activity}
            kinds={['call', 'note', 'email']}
            placeholder="How did the discovery call go?"
            pending={m.activity.isPending}
            onAdd={(body, kind, done) => m.activity.mutate({ body, kind }, { onSuccess: done, onError: toastError })}
          />
        </div>

        <div className="grid content-start gap-6">
          {l.source !== 'manual' && <AttributionCard attribution={l.attribution} />}
          <Card>
            <CardHeader className="flex-row items-center justify-between">
              <CardTitle>Contact</CardTitle>
              {open && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label="Edit contact details"
                  onClick={() => setDialog('edit')}
                >
                  <Pencil />
                </Button>
              )}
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
                <a
                  className="flex items-center gap-2 break-all text-primary hover:underline"
                  href={`mailto:${l.email}`}
                >
                  <Mail className="size-4 shrink-0" />
                  {l.email}
                </a>
              )}
              {l.postcode && (
                <p className="flex items-center gap-2">
                  <MapPin className="size-4 text-muted-foreground" />
                  {l.postcode}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Last contacted: {l.lastContactedAt ? dateTime(l.lastContactedAt as unknown as string) : 'not yet'}
              </p>
            </CardContent>
          </Card>
          {l.visit && <VisitSummaryCard visit={l.visit} />}
        </div>
      </div>

      <ScheduleVisitDialog
        open={dialog === 'schedule'}
        onOpenChange={(o) => setDialog(o ? 'schedule' : null)}
        customerName={l.fullName}
        pending={m.schedule.isPending}
        onSubmit={(v) =>
          m.schedule.mutate(
            {
              version: l.version,
              dueDate: v.dueDate,
              dueTime: v.dueTime,
              assigneeId: v.assigneeId,
              brief: v.brief || undefined,
              addressLine: v.addressLine,
            },
            { onSuccess: close, onError: toastError },
          )
        }
      />
      <RemarksDialog
        open={dialog === 'contacted'}
        onOpenChange={(o) => setDialog(o ? 'contacted' : null)}
        title="Mark as contacted"
        description="You spoke to them. Add what you learned, or leave it blank if it’s already in the activity."
        label="Call summary"
        required={false}
        confirmLabel="Mark contacted"
        pending={m.contacted.isPending}
        onSubmit={(note) =>
          m.contacted.mutate({ version: l.version, note: note || undefined }, { onSuccess: close, onError: toastError })
        }
      />
      <RemarksDialog
        open={dialog === 'not_interested'}
        onOpenChange={(o) => setDialog(o ? 'not_interested' : null)}
        title="Mark as not interested?"
        description="The lead is closed. Everything logged so far is kept."
        label="Reason"
        required={false}
        confirmLabel="Not interested"
        destructive
        pending={m.notInterested.isPending}
        onSubmit={(reason) =>
          m.notInterested.mutate(
            { version: l.version, reason: reason || undefined },
            { onSuccess: close, onError: toastError },
          )
        }
      />
      <EditContactDialog
        open={dialog === 'edit'}
        onOpenChange={(o) => setDialog(o ? 'edit' : null)}
        lead={l}
        pending={m.update.isPending}
        onSubmit={(body) => m.update.mutate(body, { onSuccess: close, onError: toastError })}
      />
    </>
  );
}

function EditContactDialog({
  open,
  onOpenChange,
  lead,
  pending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  lead: LeadDetail;
  pending: boolean;
  onSubmit: (body: {
    version: number;
    fullName?: string;
    phone?: string | null;
    email?: string | null;
    postcode?: string | null;
  }) => void;
}) {
  const initial = React.useMemo(
    () => ({
      fullName: lead.fullName,
      phone: lead.phone ?? '',
      email: lead.email ?? '',
      postcode: lead.postcode ?? '',
    }),
    [lead],
  );
  const [f, setF] = React.useState(initial);
  React.useEffect(() => {
    if (open) setF(initial);
  }, [open, initial]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));
  const changed = <K extends keyof typeof f>(k: K) => (f[k] !== initial[k] ? f[k].trim() : undefined);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Edit contact details">
        <form
          className="mt-4 grid gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            onSubmit({
              version: lead.version,
              fullName: changed('fullName'),
              phone: changed('phone'),
              email: changed('email'),
              postcode: changed('postcode'),
            });
          }}
        >
          <FormRow label="Name" htmlFor="ec-name">
            <Input id="ec-name" value={f.fullName} maxLength={160} onChange={set('fullName')} />
          </FormRow>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormRow label="Phone" htmlFor="ec-phone">
              <Input id="ec-phone" type="tel" value={f.phone} maxLength={30} onChange={set('phone')} />
            </FormRow>
            <FormRow label="Email" htmlFor="ec-email">
              <Input id="ec-email" type="email" value={f.email} onChange={set('email')} />
            </FormRow>
          </div>
          <FormRow label="Postcode" htmlFor="ec-postcode">
            <Input id="ec-postcode" value={f.postcode} maxLength={10} onChange={set('postcode')} />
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
