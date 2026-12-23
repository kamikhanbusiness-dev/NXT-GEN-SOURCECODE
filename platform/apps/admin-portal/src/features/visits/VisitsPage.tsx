import { Link, useNavigate } from 'react-router';
import type { ColumnDef } from '@tanstack/react-table';
import { CalendarCheck, ChevronRight, MapPin, Phone } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterSelect } from '@/components/data-table/FilterSelect';
import { useTableState } from '@/components/data-table/useTableState';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { StatusTabs } from '../sales/StatusTabs';
import { dayHint, useAssignees, visitWhen } from '../sales/shared';
import { tabQuery, useVisitCounts, useVisits, type Visit, type VisitTab } from './api';
import { OUTCOME_FILTER_OPTIONS, OutcomeBadge } from './Outcome';

const EMPTY: Record<VisitTab, string> = {
  today: 'No visits today',
  upcoming: 'Nothing scheduled after today',
  overdue: 'Nothing overdue',
  done: 'No finished visits yet',
};

/**
 * Owners: every visit, filterable by who is doing it. Workers: "My visits", laid out as cards for
 * use on a phone. The API returns only the worker's own visits whatever is asked.
 */
export function VisitsPage() {
  const { can } = useAuth();
  const owner = can('admin');
  const { state, update, query } = useTableState(['tab', 'assignedTo', 'outcome'], { pageSize: 50 });
  const tab = (state.filters.tab || 'today') as VisitTab;
  const counts = useVisitCounts();
  // The outcome filter only applies to done visits.
  const { tab: _tab, outcome, ...rest } = query as Record<string, unknown>;
  const list = useVisits({ ...rest, ...(tab === 'done' && owner && outcome ? { outcome } : {}), ...tabQuery(tab) });

  const tabs = (
    <StatusTabs
      value={tab}
      onChange={(t) => update({ filters: { tab: t === 'today' ? '' : t, outcome: '' } })}
      tabs={[
        { value: 'today' as const, label: 'Today', count: counts.data?.today },
        { value: 'upcoming' as const, label: 'Upcoming' },
        { value: 'overdue' as const, label: 'Overdue', count: counts.data?.overdue },
        { value: 'done' as const, label: 'Done' },
      ]}
    />
  );

  if (!owner)
    return (
      <>
        <PageHeader
          title="My visits"
          description="Visits assigned to you. Open one for directions, then mark it done with what you found."
        />
        {tabs}
        <WorkerList
          visits={list.data?.items}
          loading={list.isPending}
          error={list.error}
          retry={() => list.refetch()}
          tab={tab}
        />
      </>
    );

  return (
    <>
      <PageHeader
        title="Visits"
        description="Site visits scheduled from quotations and leads, and who is doing them."
      />
      {tabs}
      <OwnerTable
        state={state}
        update={update}
        data={list.data}
        loading={list.isPending}
        error={list.error}
        retry={() => list.refetch()}
        tab={tab}
      />
    </>
  );
}

function OwnerTable({
  state,
  update,
  data,
  loading,
  error,
  retry,
  tab,
}: {
  state: ReturnType<typeof useTableState>['state'];
  update: ReturnType<typeof useTableState>['update'];
  data: ReturnType<typeof useVisits>['data'];
  loading: boolean;
  error: unknown;
  retry: () => void;
  tab: VisitTab;
}) {
  const navigate = useNavigate();
  const assignees = useAssignees();
  const columns: ColumnDef<Visit, unknown>[] = [
    {
      id: 'due_date',
      header: 'When',
      cell: ({ row }) => <When visit={row.original} />,
    },
    {
      id: 'customer_name',
      header: 'Customer',
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="font-medium">{row.original.customerName}</p>
          <p className="truncate text-xs text-muted-foreground">
            {[row.original.postcode, row.original.serviceLabel].filter(Boolean).join(' · ')}
          </p>
        </div>
      ),
    },
    { id: 'assignee', header: 'Assigned to', cell: ({ row }) => row.original.assigneeName ?? '—' },
    {
      id: 'source',
      header: 'From',
      cell: ({ row }) => (
        <Link
          to={
            row.original.sourceType === 'quotation'
              ? `/quotations/${row.original.sourceId}`
              : `/leads/${row.original.sourceId}`
          }
          className="text-xs text-muted-foreground hover:text-primary hover:underline"
          onClick={(e) => e.stopPropagation()}
        >
          {row.original.sourceType === 'quotation' ? 'Quotation' : 'Lead'}
        </Link>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <div className="flex flex-wrap items-center gap-1">
          <StatusBadge status={row.original.overdue ? 'overdue' : row.original.status} />
          <OutcomeBadge visit={row.original} />
        </div>
      ),
    },
    {
      id: 'reference',
      header: 'Ref',
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.reference}</span>,
    },
  ];
  return (
    <DataTable
      caption="Visits"
      storageKey="visits"
      columns={columns}
      data={data}
      isLoading={loading}
      error={error}
      onRetry={retry}
      state={state}
      onStateChange={update}
      getRowId={(r) => r.id}
      searchPlaceholder="Customer, reference, postcode or phone…"
      onRowClick={(r) => navigate(`/visits/${r.id}`)}
      filters={
        <>
          <FilterSelect
            label="Assigned to"
            value={state.filters.assignedTo ?? ''}
            onChange={(v) => update({ filters: { assignedTo: v } })}
            options={(assignees.data ?? []).map((a) => ({ value: a.id, label: a.fullName }))}
          />
          {tab === 'done' && (
            <FilterSelect
              label="Outcome"
              value={state.filters.outcome ?? ''}
              onChange={(v) => update({ filters: { outcome: v } })}
              options={OUTCOME_FILTER_OPTIONS}
            />
          )}
        </>
      }
      empty={
        !state.q ? (
          <EmptyState
            icon={CalendarCheck}
            title={EMPTY[tab]}
            description="Schedule visits from a quotation or a lead."
          />
        ) : undefined
      }
    />
  );
}

function When({ visit }: { visit: Visit }) {
  const hint = visit.status === 'scheduled' ? dayHint(visit.dueDate) : null;
  return (
    <div className="whitespace-nowrap">
      <p className={cn('font-medium tabular-nums', visit.overdue && 'text-destructive')}>
        {visitWhen(visit.dueDate, null)}
      </p>
      <p className="text-xs text-muted-foreground">
        {[hint, visit.dueTime].filter(Boolean).join(' · ') || (visit.status === 'done' ? 'Done' : 'Any time')}
      </p>
    </div>
  );
}

/** Cards for the worker's phone: when, who, where, and a one-tap call. */
function WorkerList({
  visits,
  loading,
  error,
  retry,
  tab,
}: {
  visits: Visit[] | undefined;
  loading: boolean;
  error: unknown;
  retry: () => void;
  tab: VisitTab;
}) {
  if (loading)
    return (
      <div className="grid gap-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-24" />
        ))}
      </div>
    );
  if (error)
    return (
      <Card>
        <ErrorState error={error} onRetry={retry} />
      </Card>
    );
  if (!visits?.length)
    return (
      <Card>
        <EmptyState
          icon={CalendarCheck}
          title={EMPTY[tab]}
          description="New visits assigned to you also arrive by email."
        />
      </Card>
    );
  return (
    <ul className="grid gap-3">
      {visits.map((v) => (
        <li key={v.id}>
          <Card className={cn('p-0 transition-shadow hover:shadow-raised', v.overdue && 'border-destructive/30')}>
            <Link to={`/visits/${v.id}`} className="flex items-center gap-3 p-4">
              <div className="min-w-0 flex-1">
                <p className={cn('text-[12.5px] font-medium', v.overdue ? 'text-destructive' : 'text-primary')}>
                  {[dayHint(v.dueDate) ?? visitWhen(v.dueDate, null), v.dueTime].filter(Boolean).join(' · ')}
                  {v.overdue && ' · overdue'}
                </p>
                <p className="mt-0.5 truncate text-[15px] font-semibold">{v.customerName}</p>
                {(v.addressLine || v.postcode) && (
                  <p className="mt-0.5 flex items-center gap-1 truncate text-[12.5px] text-muted-foreground">
                    <MapPin className="size-3.5 shrink-0" />
                    {[v.addressLine, v.postcode].filter(Boolean).join(', ')}
                  </p>
                )}
                {v.serviceLabel && <p className="mt-0.5 text-xs text-muted-foreground">{v.serviceLabel}</p>}
              </div>
              <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
            </Link>
            {v.phone && v.status === 'scheduled' && (
              <div className="border-t px-4 py-2">
                <Button asChild variant="ghost" size="sm" className="-ml-2">
                  <a href={`tel:${v.phone}`}>
                    <Phone />
                    Call {v.phone}
                  </a>
                </Button>
              </div>
            )}
          </Card>
        </li>
      ))}
    </ul>
  );
}
