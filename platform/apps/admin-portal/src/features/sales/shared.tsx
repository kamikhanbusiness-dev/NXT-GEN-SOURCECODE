/**
 * Pieces shared by Quotations, Leads and Visits (docs/SALES-REVAMP-SPEC.md §4):
 * the activity timeline with its note box, the Schedule-visit dialog, and the remarks dialog.
 */
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { CalendarPlus, Mail, MessageSquare, Phone, Send } from 'lucide-react';
import { businessToday, type ManualActivityKind } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { FormRow } from '@/components/common/FormRow';
import { call, client, type Schemas } from '@/lib/api';
import { dateTime } from '@/lib/utils';

export type Activity = Schemas['ActivityResponse'];
export type Visit = Schemas['VisitResponse'];

/** "Thu 10 Dec 2026 · 09:30" from a London calendar date and optional time. */
export function visitWhen(dueDate: string, dueTime?: string | null, opts: { weekday?: boolean } = {}) {
  const d = new Date(`${dueDate}T12:00:00Z`);
  const day = d.toLocaleDateString('en-GB', {
    weekday: opts.weekday === false ? undefined : 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  return dueTime ? `${day} · ${dueTime}` : day;
}

/** Relative day label for a due date: Today, Tomorrow, Yesterday or nothing. */
export function dayHint(dueDate: string): string | null {
  const today = businessToday();
  const diff = Math.round((Date.parse(dueDate) - Date.parse(today)) / 86_400_000);
  return diff === 0 ? 'Today' : diff === 1 ? 'Tomorrow' : diff === -1 ? 'Yesterday' : null;
}

export const useAssignees = (enabled = true) =>
  useQuery({
    queryKey: ['visits', 'assignees'],
    enabled,
    staleTime: 5 * 60_000,
    queryFn: () => call(() => client.GET('/admin/v1/visits/assignees')),
  });

const KIND_ICON: Partial<Record<Activity['kind'], React.ElementType>> = { call: Phone, email: Mail };

/** Timeline, newest first, with a box to add a note (and, for owners, log a call or email). */
export function ActivityCard({
  items,
  onAdd,
  pending,
  kinds = ['note'],
  placeholder = 'Add a note…',
  title = 'Activity',
}: {
  items: Activity[];
  onAdd?: (body: string, kind: ManualActivityKind, done: () => void) => void;
  pending?: boolean;
  kinds?: ManualActivityKind[];
  placeholder?: string;
  title?: string;
}) {
  const [body, setBody] = React.useState('');
  const [kind, setKind] = React.useState<ManualActivityKind>(kinds[0] ?? 'note');
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent className="grid gap-4">
        {onAdd && (
          <form
            className="grid gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (body.trim()) onAdd(body.trim(), kind, () => setBody(''));
            }}
          >
            <label htmlFor="activity-body" className="sr-only">
              {placeholder}
            </label>
            <Textarea
              id="activity-body"
              rows={2}
              placeholder={placeholder}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
            <div className="flex items-center justify-end gap-2">
              {kinds.length > 1 && (
                <NativeSelect
                  aria-label="What kind of entry"
                  className="h-7 w-36 text-xs"
                  value={kind}
                  onChange={(e) => setKind(e.target.value as ManualActivityKind)}
                >
                  <option value="note">Note</option>
                  <option value="call">Phone call</option>
                  <option value="email">Email</option>
                </NativeSelect>
              )}
              <Button type="submit" size="sm" disabled={!body.trim() || pending}>
                <Send />
                {kind === 'call' ? 'Log call' : kind === 'email' ? 'Log email' : 'Add note'}
              </Button>
            </div>
          </form>
        )}
        <ol className="relative grid gap-4 border-l pl-5">
          {items.length === 0 && <li className="text-sm text-muted-foreground">Nothing yet.</li>}
          {items.map((a) => {
            const Icon = KIND_ICON[a.kind] ?? MessageSquare;
            return (
              <li key={a.id} className="relative">
                <span
                  className="absolute -left-[25px] top-1 grid size-3 place-items-center rounded-full border-2 border-card bg-ring"
                  aria-hidden
                />
                <p className="whitespace-pre-line text-sm">
                  {(a.kind === 'call' || a.kind === 'email') && (
                    <Icon className="mr-1.5 inline size-3.5 -translate-y-px text-muted-foreground" aria-hidden />
                  )}
                  {a.body}
                </p>
                <p className="text-xs text-muted-foreground">
                  {a.authorName ?? (a.authorId ? 'Team' : 'System')} · {dateTime(a.createdAt as unknown as string)}
                </p>
              </li>
            );
          })}
        </ol>
      </CardContent>
    </Card>
  );
}

export interface ScheduleValues {
  dueDate: string;
  dueTime: string | null;
  assigneeId: string;
  brief: string;
  addressLine: string;
}

/** Schedule visit: date (required), time, assignee (Worker or Owner, required), brief and address. */
export function ScheduleVisitDialog({
  open,
  onOpenChange,
  customerName,
  defaultAddress = '',
  pending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  customerName: string;
  defaultAddress?: string;
  pending?: boolean;
  onSubmit: (v: ScheduleValues) => void;
}) {
  const assignees = useAssignees(open);
  const today = businessToday();
  const [v, setV] = React.useState<ScheduleValues>({
    dueDate: '',
    dueTime: null,
    assigneeId: '',
    brief: '',
    addressLine: defaultAddress,
  });
  const [errors, setErrors] = React.useState<Partial<Record<keyof ScheduleValues, string>>>({});
  React.useEffect(() => {
    if (open) {
      setV({ dueDate: '', dueTime: null, assigneeId: '', brief: '', addressLine: defaultAddress });
      setErrors({});
    }
  }, [open, defaultAddress]);
  const set = <K extends keyof ScheduleValues>(k: K, value: ScheduleValues[K]) => {
    setV((p) => ({ ...p, [k]: value }));
    setErrors((e) => (e[k] ? { ...e, [k]: undefined } : e));
  };

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const err: typeof errors = {};
    if (!v.dueDate) err.dueDate = 'Pick the visit date';
    else if (v.dueDate < today) err.dueDate = 'The date can’t be in the past';
    if (!v.assigneeId) err.assigneeId = 'Choose who goes';
    setErrors(err);
    if (Object.keys(err).length === 0) onSubmit(v);
  }

  const workers = assignees.data?.filter((a) => a.roleKey === 'worker') ?? [];
  const owners = assignees.data?.filter((a) => a.roleKey !== 'worker') ?? [];
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title="Schedule a visit" description={`For ${customerName}. The person you choose gets an email.`}>
        <form className="mt-4 grid gap-4" onSubmit={submit} noValidate>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormRow label="Date" htmlFor="visit-date" error={errors.dueDate}>
              <Input
                id="visit-date"
                type="date"
                min={today}
                value={v.dueDate}
                onChange={(e) => set('dueDate', e.target.value)}
                aria-invalid={!!errors.dueDate}
              />
            </FormRow>
            <FormRow label="Time (optional)" htmlFor="visit-time">
              <Input
                id="visit-time"
                type="time"
                step={900}
                value={v.dueTime ?? ''}
                onChange={(e) => set('dueTime', e.target.value || null)}
              />
            </FormRow>
          </div>
          <FormRow
            label="Assign to"
            htmlFor="visit-assignee"
            error={errors.assigneeId}
            hint={assignees.data && workers.length === 0 ? 'No workers yet: invite them in Team & roles.' : undefined}
          >
            <NativeSelect
              id="visit-assignee"
              value={v.assigneeId}
              onChange={(e) => set('assigneeId', e.target.value)}
              disabled={assignees.isPending}
            >
              <option value="">{assignees.isPending ? 'Loading…' : 'Choose a person…'}</option>
              {workers.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.fullName}
                </option>
              ))}
              {owners.map((a) => (
                <option key={a.id} value={a.id}>
                  {`${a.fullName} (owner)`}
                </option>
              ))}
            </NativeSelect>
          </FormRow>
          <FormRow label="Address" htmlFor="visit-address" hint="Shown to the person doing the visit">
            <Input
              id="visit-address"
              value={v.addressLine}
              maxLength={300}
              onChange={(e) => set('addressLine', e.target.value)}
            />
          </FormRow>
          <FormRow label="Brief (optional)" htmlFor="visit-brief" hint="What to check, what to bring, access notes">
            <Textarea
              id="visit-brief"
              rows={3}
              maxLength={4000}
              value={v.brief}
              onChange={(e) => set('brief', e.target.value)}
            />
          </FormRow>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              <CalendarPlus />
              Schedule visit
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** A dialog that asks for text before confirming (reject remarks, visit remarks, reasons). */
export function RemarksDialog({
  open,
  onOpenChange,
  title,
  description,
  label,
  required = true,
  confirmLabel,
  destructive,
  pending,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  label: string;
  required?: boolean;
  confirmLabel: string;
  destructive?: boolean;
  pending?: boolean;
  onSubmit: (text: string) => void;
}) {
  const [text, setText] = React.useState('');
  const [error, setError] = React.useState<string>();
  React.useEffect(() => {
    if (open) {
      setText('');
      setError(undefined);
    }
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent title={title} description={description}>
        <form
          className="mt-4 grid gap-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (required && !text.trim()) return setError('This is required');
            onSubmit(text.trim());
          }}
        >
          <FormRow label={required ? label : `${label} (optional)`} htmlFor="remarks" error={error}>
            <Textarea
              id="remarks"
              rows={4}
              maxLength={5000}
              value={text}
              onChange={(e) => setText(e.target.value)}
              autoFocus
            />
          </FormRow>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant={destructive ? 'destructive' : 'default'} disabled={pending}>
              {confirmLabel}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
