import * as React from 'react';
import { useNavigate } from 'react-router';
import type { ColumnDef } from '@tanstack/react-table';
import { Calculator, Mail, PenLine, Phone, PhoneCall, UserPlus, UserRound } from 'lucide-react';
import {
  LEAD_SOURCE_LABEL,
  LEAD_STATUS_LABEL,
  LEAD_STATUSES,
  type LeadSource,
  type LeadStatus,
} from '@nxtgen/shared-types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { DataTable } from '@/components/data-table/DataTable';
import { useTableState } from '@/components/data-table/useTableState';
import { EmptyState } from '@/components/common/EmptyState';
import { FormRow } from '@/components/common/FormRow';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { applyServerErrors, ApiError } from '@/lib/api';
import { toastError } from '@/lib/toast-error';
import { ago } from '@/lib/utils';
import { StatusTabs } from '../sales/StatusTabs';
import { ChannelCell, CHANNEL_OPTIONS } from '../sales/Attribution';
import { FilterSelect } from '@/components/data-table/FilterSelect';
import { useCreateLead, useLeadCounts, useLeads, type Lead } from './api';

const SOURCE: Record<LeadSource, { icon: React.ElementType; tone: 'danger' | 'info' | 'neutral' }> = {
  callback: { icon: PhoneCall, tone: 'danger' },
  contact_form: { icon: Mail, tone: 'info' },
  estimate_email: { icon: Calculator, tone: 'info' },
  manual: { icon: PenLine, tone: 'neutral' },
};

export function SourceBadge({ source }: { source: LeadSource }) {
  const s = SOURCE[source];
  return (
    <Badge tone={s.tone}>
      <s.icon />
      {LEAD_SOURCE_LABEL[source]}
    </Badge>
  );
}

export function LeadsPage() {
  const navigate = useNavigate();
  const [adding, setAdding] = React.useState(false);
  const { state, update, query } = useTableState(['status', 'channel'], { sort: 'last_submitted_at', dir: 'desc' });
  // Opens on New: enquiries waiting for a first call.
  const status = (state.filters.status || 'new') as LeadStatus | 'all';
  const q = useLeads({ ...query, status: status === 'all' ? undefined : status });
  const counts = useLeadCounts();

  const columns: ColumnDef<Lead, unknown>[] = [
    {
      id: 'full_name',
      header: 'Name',
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="font-medium">{row.original.fullName}</p>
          <p className="flex flex-wrap gap-x-3 text-xs text-muted-foreground">
            {row.original.phone && (
              <a
                href={`tel:${row.original.phoneE164 ?? row.original.phone}`}
                className="inline-flex items-center gap-1 hover:text-primary"
                onClick={(e) => e.stopPropagation()}
                title="Call"
              >
                <Phone className="size-3" />
                {row.original.phone}
              </a>
            )}
            {row.original.email && <span className="truncate">{row.original.email}</span>}
          </p>
          {row.original.message && (
            <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-muted-foreground/80">{row.original.message}</p>
          )}
        </div>
      ),
    },
    { id: 'about', header: 'About', cell: ({ row }) => row.original.serviceLabel || '—' },
    { id: 'source', header: 'Source', cell: ({ row }) => <SourceBadge source={row.original.source} /> },
    {
      id: 'channel',
      header: 'Came from',
      cell: ({ row }) => (
        <ChannelCell attribution={row.original.attribution} manual={row.original.source === 'manual'} />
      ),
    },
    { id: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: 'last_submitted_at',
      header: 'Received',
      cell: ({ row }) => (
        <div className="text-muted-foreground">
          {ago(row.original.lastSubmittedAt as unknown as string)}
          {row.original.submissionCount > 1 && <span className="ml-1 text-xs">(×{row.original.submissionCount})</span>}
        </div>
      ),
    },
    {
      id: 'last_contacted_at',
      header: 'Last contacted',
      cell: ({ row }) => (
        <span className="text-muted-foreground">
          {row.original.lastContactedAt ? ago(row.original.lastContactedAt as unknown as string) : 'Not yet'}
        </span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Leads"
        description="Contact-form enquiries and call-back requests. Call each one, then schedule a visit or close it."
        actions={
          <Button onClick={() => setAdding(true)}>
            <UserPlus />
            Add lead
          </Button>
        }
      />
      <StatusTabs
        value={status}
        onChange={(s) => update({ filters: { status: s === 'new' ? '' : s } })}
        tabs={[
          ...LEAD_STATUSES.map((s) => ({ value: s, label: LEAD_STATUS_LABEL[s], count: counts.data?.[s] })),
          { value: 'all' as const, label: 'All' },
        ]}
      />
      <DataTable
        caption="Leads"
        storageKey="leads-v2"
        columns={columns}
        data={q.data}
        isLoading={q.isPending}
        error={q.error}
        onRetry={() => q.refetch()}
        state={state}
        onStateChange={update}
        getRowId={(r) => r.id}
        sortable={['full_name', 'status', 'last_submitted_at', 'last_contacted_at']}
        searchPlaceholder="Name, email, phone or reference…"
        onRowClick={(r) => navigate(`/leads/${r.id}`)}
        filters={
          <FilterSelect
            label="Came from"
            value={state.filters.channel ?? ''}
            onChange={(v) => update({ filters: { channel: v } })}
            options={CHANNEL_OPTIONS}
          />
        }
        empty={
          !state.q ? (
            <EmptyState
              icon={UserRound}
              title={status === 'new' ? 'No new enquiries' : 'No leads here'}
              description="Contact-form messages and call-back requests from the website appear here."
            />
          ) : undefined
        }
      />
      <AddLeadDialog
        open={adding}
        onOpenChange={setAdding}
        onCreated={(id) => {
          setAdding(false);
          void navigate(`/leads/${id}`);
        }}
      />
    </>
  );
}

/** A phone call or walk-in. Same duplicate check as the website: a repeat joins the open lead. */
function AddLeadDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onCreated: (id: string) => void;
}) {
  const create = useCreateLead();
  const blank = { fullName: '', phone: '', email: '', postcode: '', message: '' };
  const [f, setF] = React.useState(blank);
  const [errors, setErrors] = React.useState<Record<string, string>>({});
  React.useEffect(() => {
    if (open) {
      setF(blank);
      setErrors({});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- reset only when the dialog opens
  }, [open]);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((p) => ({ ...p, [k]: e.target.value }));

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const err: Record<string, string> = {};
    if (!f.fullName.trim()) err.fullName = 'Enter their name';
    if (!f.phone.trim() && !f.email.trim()) err.phone = 'Enter a phone number or an email';
    setErrors(err);
    if (Object.keys(err).length) return;
    create.mutate(
      {
        fullName: f.fullName.trim(),
        phone: f.phone.trim() || undefined,
        email: f.email.trim() || undefined,
        postcode: f.postcode.trim() || undefined,
        message: f.message.trim() || undefined,
      },
      {
        onSuccess: (l) => onCreated(l.id),
        onError: (e) => {
          const fields: Record<string, string> = {};
          applyServerErrors<Record<string, string>>(e, (k, v) => (fields[String(k)] = v.message ?? 'Check this'));
          if (Object.keys(fields).length) setErrors(fields);
          else if (!(e instanceof ApiError && e.code === 'VALIDATION_FAILED')) toastError(e);
        },
      },
    );
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Add a lead"
        description="Someone who phoned or walked in. Calls from the website arrive by themselves."
      >
        <form className="mt-4 grid gap-4" onSubmit={submit} noValidate>
          <FormRow label="Name" htmlFor="nl-name" error={errors.fullName}>
            <Input id="nl-name" value={f.fullName} maxLength={160} onChange={set('fullName')} autoFocus />
          </FormRow>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormRow label="Phone" htmlFor="nl-phone" error={errors.phone}>
              <Input id="nl-phone" type="tel" value={f.phone} maxLength={30} onChange={set('phone')} />
            </FormRow>
            <FormRow label="Email" htmlFor="nl-email" error={errors.email}>
              <Input id="nl-email" type="email" value={f.email} onChange={set('email')} />
            </FormRow>
          </div>
          <FormRow label="Postcode (optional)" htmlFor="nl-postcode" error={errors.postcode}>
            <Input id="nl-postcode" value={f.postcode} maxLength={10} onChange={set('postcode')} />
          </FormRow>
          <FormRow label="What they want (optional)" htmlFor="nl-message">
            <Textarea id="nl-message" rows={3} value={f.message} maxLength={5000} onChange={set('message')} />
          </FormRow>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={create.isPending}>
              Add lead
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
