import * as React from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CalendarPlus, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { NativeSelect } from '@/components/ui/native-select';
import { call, client } from '@/lib/api';
import { toastError } from '@/lib/toast-error';
import { usePipelineRefresh } from '../pipeline/pipeline';

const DAYS = [
  [1, 'Mon'],
  [2, 'Tue'],
  [3, 'Wed'],
  [4, 'Thu'],
  [5, 'Fri'],
  [6, 'Sat'],
  [7, 'Sun'],
] as const;
const iso = (d: Date) => d.toISOString().slice(0, 10);

/**
 * Admins open bookable times (availability slots). Jobs from accepted quotations and online
 * bookings are booked into these. Overlapping times for the same team are skipped by the database.
 */
export function OpenTimesCard() {
  const refresh = usePipelineRefresh();
  const [open, setOpen] = React.useState(false);
  const today = new Date();
  const [fromDate, setFromDate] = React.useState(iso(new Date(today.getTime() + 86_400_000)));
  const [toDate, setToDate] = React.useState(iso(new Date(today.getTime() + 28 * 86_400_000)));
  const [weekdays, setWeekdays] = React.useState<number[]>([1, 2, 3, 4, 5]);
  const [times, setTimes] = React.useState('08:30, 13:00');
  const [duration, setDuration] = React.useState(240);
  const [team, setTeam] = React.useState('team-1');
  const [serviceId, setServiceId] = React.useState('');
  const services = useQuery({
    queryKey: ['services', 'options'],
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const r = (await call(() =>
        client.GET('/admin/v1/services', { params: { query: { pageSize: 100 } as never } }),
      )) as unknown as
        { items: { id: string; name: string; status: string }[] } | { id: string; name: string; status: string }[];
      return (Array.isArray(r) ? r : r.items).filter((s) => s.status === 'active');
    },
    enabled: open,
  });

  const timeList = times
    .split(/[,\s]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const timesValid = timeList.length > 0 && timeList.every((t) => /^([01]\d|2[0-3]):[0-5]\d$/.test(t));

  const generate = useMutation({
    mutationFn: () =>
      call(() =>
        client.POST('/admin/v1/slots/generate', {
          body: {
            fromDate,
            toDate,
            weekdays,
            times: timeList,
            durationMinutes: duration,
            resourceKey: team.trim() || undefined,
            serviceId: serviceId || undefined,
          },
        }),
      ),
    onSuccess: (r) => {
      refresh();
      const res = r as unknown as { created: number; skippedOverlaps: number };
      toast.success(`Opened ${res.created} time${res.created === 1 ? '' : 's'}`, {
        description: res.skippedOverlaps
          ? `${res.skippedOverlaps} skipped: that team already has a time then.`
          : undefined,
      });
    },
    onError: (e) => toastError(e, 'Could not open the times'),
  });

  return (
    <Card className="mb-6">
      <CardHeader className="flex-row items-center justify-between">
        <CardTitle>Open times</CardTitle>
        <Button variant="ghost" size="sm" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
          {open ? 'Hide' : 'Open new times'}
          <ChevronDown className={open ? 'rotate-180 transition-transform' : 'transition-transform'} />
        </Button>
      </CardHeader>
      {open && (
        <CardContent>
          <form
            className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (timesValid && weekdays.length) generate.mutate();
            }}
          >
            <div className="grid gap-1.5">
              <Label htmlFor="ot-from">From</Label>
              <Input id="ot-from" type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ot-to">To (max 120 days)</Label>
              <Input id="ot-to" type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} />
            </div>
            <fieldset className="grid gap-1.5">
              <legend className="mb-1.5 text-sm font-medium">Days</legend>
              <div className="flex flex-wrap gap-1.5">
                {DAYS.map(([n, label]) => {
                  const on = weekdays.includes(n);
                  return (
                    <Button
                      key={n}
                      type="button"
                      size="sm"
                      variant={on ? 'default' : 'outline'}
                      aria-pressed={on}
                      onClick={() => setWeekdays((w) => (on ? w.filter((x) => x !== n) : [...w, n].sort()))}
                    >
                      {label}
                    </Button>
                  );
                })}
              </div>
            </fieldset>
            <div className="grid gap-1.5">
              <Label htmlFor="ot-times">Start times</Label>
              <Input
                id="ot-times"
                value={times}
                onChange={(e) => setTimes(e.target.value)}
                aria-invalid={!timesValid}
              />
              <p className="text-xs text-muted-foreground">24-hour, comma separated, e.g. 08:30, 13:00</p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ot-duration">Length of each job</Label>
              <NativeSelect id="ot-duration" value={duration} onChange={(e) => setDuration(Number(e.target.value))}>
                {[60, 90, 120, 180, 240, 300, 360, 480].map((m) => (
                  <option key={m} value={m}>
                    {m < 60 ? `${m} min` : `${m / 60} hour${m === 60 ? '' : 's'}`}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ot-team">Team</Label>
              <Input
                id="ot-team"
                value={team}
                onChange={(e) => setTeam(e.target.value.toLowerCase().replace(/[^a-z0-9_-]/g, '-'))}
              />
              <p className="text-xs text-muted-foreground">A team can only be in one place at a time.</p>
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="ot-service">Only for</Label>
              <NativeSelect id="ot-service" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
                <option value="">Any service</option>
                {services.data?.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </NativeSelect>
            </div>
            <div className="flex items-end sm:col-span-2 lg:col-span-3">
              <Button type="submit" disabled={!timesValid || weekdays.length === 0 || generate.isPending}>
                <CalendarPlus />
                Open these times
              </Button>
            </div>
          </form>
        </CardContent>
      )}
    </Card>
  );
}
