import { useNavigate } from 'react-router';
import type { ColumnDef } from '@tanstack/react-table';
import { FileText } from 'lucide-react';
import { QUOTATION_STATUS_LABEL, QUOTATION_STATUSES, type QuotationStatus } from '@nxtgen/shared-types';
import { DataTable } from '@/components/data-table/DataTable';
import { useTableState } from '@/components/data-table/useTableState';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { StatusTabs } from '../sales/StatusTabs';
import { ChannelCell, CHANNEL_OPTIONS } from '../sales/Attribution';
import { FilterSelect } from '@/components/data-table/FilterSelect';
import { ago, dateOnly } from '@/lib/utils';
import { useQuotationCounts, useQuotations, type Quotation } from './api';

export function QuotationsListPage() {
  const navigate = useNavigate();
  const { state, update, query } = useTableState(['status', 'channel'], { sort: 'submitted_at', dir: 'desc' });
  // Opens on New: the review queue. "all" shows every status.
  const status = (state.filters.status || 'new') as QuotationStatus | 'all';
  const q = useQuotations({ ...query, status: status === 'all' ? undefined : status });
  const counts = useQuotationCounts();

  const columns: ColumnDef<Quotation, unknown>[] = [
    {
      id: 'reference',
      header: 'Reference',
      enableHiding: false,
      cell: ({ row }) => <span className="font-mono text-xs">{row.original.reference}</span>,
    },
    {
      id: 'customer_name',
      header: 'Customer',
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="font-medium">{row.original.customerName}</p>
          <p className="truncate text-xs text-muted-foreground">{row.original.phone ?? row.original.email}</p>
        </div>
      ),
    },
    { id: 'postcode', header: 'Postcode', cell: ({ row }) => row.original.postcode ?? '—' },
    { id: 'channel', header: 'Came from', cell: ({ row }) => <ChannelCell attribution={row.original.attribution} /> },
    {
      id: 'estimate',
      header: 'Online estimate',
      cell: ({ row }) => {
        const e = (row.original.answers as { estimate?: { installMin: number; installMax: number } }).estimate;
        return e ? (
          <span className="tabular-nums">
            £{e.installMin.toLocaleString('en-GB')} – £{e.installMax.toLocaleString('en-GB')}
          </span>
        ) : (
          <span className="text-muted-foreground">—</span>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      cell: ({ row }) => (
        <div className="grid gap-0.5">
          <StatusBadge status={row.original.status} />
          {row.original.decidedAt && (
            <span className="text-[11px] text-muted-foreground">
              {dateOnly(row.original.decidedAt as unknown as string)}
            </span>
          )}
        </div>
      ),
    },
    {
      id: 'submitted_at',
      header: 'Received',
      cell: ({ row }) => (
        <span className="text-muted-foreground">{ago(row.original.submittedAt as unknown as string)}</span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title="Quotations"
        description="Requests from the website’s instant quote. Review each one, then schedule a visit, reject it or let it expire."
      />
      <StatusTabs
        value={status}
        onChange={(s) => update({ filters: { status: s === 'new' ? '' : s } })}
        tabs={[
          ...QUOTATION_STATUSES.map((s) => ({ value: s, label: QUOTATION_STATUS_LABEL[s], count: counts.data?.[s] })),
          { value: 'all' as const, label: 'All' },
        ]}
      />
      <DataTable
        caption="Quotations"
        storageKey="quotations"
        columns={columns}
        data={q.data}
        isLoading={q.isPending}
        error={q.error}
        onRetry={() => q.refetch()}
        state={state}
        onStateChange={update}
        getRowId={(r) => r.id}
        sortable={['customer_name', 'status', 'submitted_at']}
        searchPlaceholder="Name, email, reference or postcode…"
        onRowClick={(r) => navigate(`/quotations/${r.id}`)}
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
              icon={FileText}
              title={status === 'new' ? 'Nothing waiting for review' : 'No quotations here'}
              description="Requests from the website’s quotation form appear here as New."
            />
          ) : undefined
        }
      />
    </>
  );
}
