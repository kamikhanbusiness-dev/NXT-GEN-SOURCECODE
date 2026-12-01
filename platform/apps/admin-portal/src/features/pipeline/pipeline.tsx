import * as React from 'react';
import { Link } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CalendarPlus, CalendarCheck, CheckCheck, Clock } from 'lucide-react';
import { JOB_STAGE_LABEL, type JobStage } from '@nxtgen/shared-types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { Textarea } from '@/components/ui/textarea';
import { StatusBadge } from '@/components/common/StatusBadge';
import { call, client, type Schemas } from '@/lib/api';
import { toastError } from '@/lib/toast-error';
import { dateTime } from '@/lib/utils';

/**
 * Sales pipeline UI (BUSINESS-RULES #20): lead → quotation → accepted → booked job → done.
 * The API and database keep the records in step; these components show where things stand and
 * offer the next step.
 */

const STAGE_TONE: Record<JobStage, 'warning' | 'info' | 'success'> = {
  to_schedule: 'warning',
  scheduled: 'info',
  completed: 'success',
};
const STAGE_ICON: Record<JobStage, React.ElementType> = {
  to_schedule: Clock,
  scheduled: CalendarCheck,
  completed: CheckCheck,
};

export function JobStageBadge({ stage }: { stage: JobStage | null | undefined }) {
  if (!stage) return null;
  const I = STAGE_ICON[stage];
  return (
    <Badge tone={STAGE_TONE[stage]}>
      <I />
      {JOB_STAGE_LABEL[stage]}
    </Badge>
  );
}

/** Invalidate everything a pipeline move can change. */
export function usePipelineRefresh() {
  const qc = useQueryClient();
  return () => {
    for (const key of ['quotations', 'leads', 'appointments', 'slots', 'dashboard'])
      void qc.invalidateQueries({ queryKey: [key] });
  };
}

type Service = { id: string; name: string; status: string };
type Slot = Schemas['SlotResponse'];

/** Open slots for the next 8 weeks (admin view of availability). */
function useOpenSlots() {
  return useQuery({
    queryKey: ['slots', 'open'],
    queryFn: async () => {
      const from = new Date();
      const to = new Date(from.getTime() + 56 * 86_400_000);
      const slots = (await call(() =>
        client.GET('/admin/v1/slots', { params: { query: { from: from.toISOString(), to: to.toISOString() } } }),
      )) as unknown as Slot[];
      const now = Date.now();
      return slots.filter((s) => !s.isBlocked && s.bookedCount < s.capacity && new Date(s.startsAt).getTime() > now);
    },
  });
}

function useServices() {
  return useQuery({
    queryKey: ['services', 'options'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const r = (await call(() =>
        client.GET('/admin/v1/services', { params: { query: { pageSize: 100 } as never } }),
      )) as unknown as { items: Service[] } | Service[];
      return (Array.isArray(r) ? r : r.items).filter((s) => s.status === 'active');
    },
  });
}

/**
 * The "Job" card on a quotation: where the job stands, the jobs booked for it, and, once the
 * customer has accepted and nothing is booked, the form to book it.
 */
export function QuotationJobCard({
  quotation,
  editable,
}: {
  quotation: Schemas['QuotationDetailResponse'];
  editable: boolean;
}) {
  const q = quotation;
  const refresh = usePipelineRefresh();
  const services = useServices();
  const slots = useOpenSlots();
  const [serviceId, setServiceId] = React.useState(q.serviceId ?? '');
  const [slotId, setSlotId] = React.useState('');
  const [notes, setNotes] = React.useState('');
  const book = useMutation({
    mutationFn: () =>
      call(() =>
        client.POST('/admin/v1/quotations/{id}/appointments', {
          params: { path: { id: q.id } },
          body: { version: q.version, slotId, serviceId: serviceId || undefined, notes: notes.trim() || undefined },
        }),
      ),
    onSuccess: (a) => {
      refresh();
      setSlotId('');
      setNotes('');
      toast.success(`Job ${a.reference} booked for ${dateTime(a.startsAt as unknown as string)}`, {
        description: 'The customer has been emailed the confirmation.',
      });
    },
    onError: (e) => toastError(e, 'Could not book the job'),
  });

  if (q.status !== 'accepted' && q.appointments.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Job</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          The job can be booked once the customer accepts the quotation.
        </CardContent>
      </Card>
    );
  }

  const usable = (slots.data ?? []).filter((s) => !s.serviceId || !serviceId || s.serviceId === serviceId);
  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Job</CardTitle>
        <JobStageBadge stage={q.jobStage} />
      </CardHeader>
      <CardContent className="grid gap-4">
        {q.appointments.length > 0 && (
          <ul className="grid gap-2">
            {q.appointments.map((a) => (
              <li key={a.id} className="flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-sm">
                <span>
                  <span className="font-mono text-xs">{a.reference}</span>
                  <span className="block text-muted-foreground">{dateTime(a.startsAt as unknown as string)}</span>
                </span>
                <StatusBadge status={a.status} />
              </li>
            ))}
          </ul>
        )}

        {editable && q.jobStage === 'to_schedule' && (
          <form
            className="grid gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (slotId) book.mutate();
            }}
          >
            <div className="grid gap-1.5">
              <Label htmlFor="job-service">Service</Label>
              <NativeSelect id="job-service" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                <option value="">Choose a service</option>
                {services.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="job-slot">When</Label>
              <NativeSelect
                id="job-slot"
                value={slotId}
                onChange={(e) => setSlotId(e.target.value)}
                disabled={slots.isPending}
              >
                <option value="">
                  {slots.isPending ? 'Loading times…' : usable.length ? 'Choose a time' : 'No open times'}
                </option>
                {usable.map((s) => (
                  <option key={s.id} value={s.id}>
                    {dateTime(s.startsAt as unknown as string)} · {s.resourceKey}
                    {s.capacity > 1 ? ` (${s.capacity - s.bookedCount} left)` : ''}
                  </option>
                ))}
              </NativeSelect>
              {!slots.isPending && usable.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No open times in the next 8 weeks. An admin can open times on the{' '}
                  <Link to="/appointments" className="text-primary hover:underline">
                    Bookings
                  </Link>{' '}
                  page.
                </p>
              )}
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="job-notes">Notes for the team</Label>
              <Textarea
                id="job-notes"
                rows={2}
                placeholder="Access, parking, parts to bring…"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={!slotId || !serviceId || book.isPending}>
              <CalendarPlus />
              Book the job
            </Button>
            <p className="text-xs text-muted-foreground">
              The customer is emailed a confirmation with a link to manage the booking.
            </p>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

const STEPS = ['Lead', 'Quoting', 'Accepted', 'Job booked', 'Done'] as const;

/** Where a lead is in the pipeline, from its quotations and jobs. */
export function pipelineStep(lead: Schemas['LeadDetailResponse']): number {
  const stages = lead.quotations.map((q) => q.jobStage);
  if (stages.includes('completed') || lead.appointments.some((a) => a.status === 'completed')) return 4;
  if (stages.includes('scheduled') || lead.appointments.some((a) => a.status === 'pending' || a.status === 'confirmed'))
    return 3;
  if (lead.quotations.some((q) => q.status === 'accepted')) return 2;
  if (lead.quotations.some((q) => ['new', 'in_review', 'quoted'].includes(q.status))) return 1;
  return 0;
}

export function PipelineSteps({ step, lost }: { step: number; lost: boolean }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-2 text-sm" aria-label="Pipeline stage">
      {STEPS.map((s, i) => {
        const done = !lost && i < step;
        const current = !lost && i === step;
        return (
          <li key={s} className="flex items-center gap-2" aria-current={current ? 'step' : undefined}>
            <span
              className={
                current
                  ? 'rounded-full bg-primary px-3 py-1 font-medium text-primary-foreground'
                  : done
                    ? 'rounded-full bg-primary/10 px-3 py-1 text-primary'
                    : 'rounded-full bg-muted px-3 py-1 text-muted-foreground'
              }
            >
              {s}
            </span>
            {i < STEPS.length - 1 && (
              <span className="text-muted-foreground" aria-hidden>
                →
              </span>
            )}
          </li>
        );
      })}
      {lost && <StatusBadge status="lost" />}
    </ol>
  );
}
