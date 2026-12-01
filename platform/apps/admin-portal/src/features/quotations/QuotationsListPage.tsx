import { CHANNEL_OPTIONS, ChannelBadge, estimateText } from './channel';
import { useNavigate } from 'react-router';
import type { ColumnDef } from '@tanstack/react-table';
import { CheckCircle2, Download, FileText, XCircle } from 'lucide-react';
import { QUOTATION_STATUSES } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterSelect } from '@/components/data-table/FilterSelect';
import { useTableState } from '@/components/data-table/useTableState';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { toastError } from '@/lib/toast-error';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { download } from '@/lib/api';
import { RequireRole } from '@/lib/auth';
import { ago, downloadBlob, titleCase } from '@/lib/utils';
import { useQuotationMutations, useQuotations, useTeam, type Quotation } from './api';

export function QuotationsListPage() {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const team = useTeam();
  const { state, update, query } = useTableState(['status', 'assignedTo', 'channel'], {
    sort: 'submitted_at',
    dir: 'desc',
  });
  const q = useQuotations(query);
  const { bulkStatus } = useQuotationMutations();
  const nameOf = (id: string | null) => (id ? (team.data?.find((u) => u.id === id)?.fullName ?? '…') : 'Unassigned');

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
        <div>
          <p className="font-medium">{row.original.customerName}</p>
          <p className="text-xs text-muted-foreground">{row.original.email ?? row.original.phone}</p>
        </div>
      ),
    },
    { id: 'channel', header: 'Channel', cell: ({ row }) => <ChannelBadge channel={row.original.channel} /> },
    { id: 'postcode', header: 'Postcode', cell: ({ row }) => row.original.postcode ?? '—' },
    {
      id: 'total_minor',
      header: 'Estimate',
      cell: ({ row }) => <span className="tabular-nums">{estimateText(row.original)}</span>,
    },
    { id: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: 'assignee',
      header: 'Assigned',
      cell: ({ row }) => <span className="text-muted-foreground">{nameOf(row.original.assignedTo)}</span>,
    },
    {
      id: 'submitted_at',
      header: 'Received',
      cell: ({ row }) => (
        <span className="text-muted-foreground">{ago(row.original.submittedAt as unknown as string)}</span>
      ),
    },
  ];

  async function exportCsv() {
    try {
      const params = new URLSearchParams(
        Object.entries(query)
          .filter(([, v]) => v !== undefined && v !== '')
          .map(([k, v]) => [k, String(v)]),
      );
      downloadBlob(
        await download(`/admin/v1/quotations/export.csv?${params}`),
        `quotations-${new Date().toISOString().slice(0, 10)}.csv`,
      );
    } catch (e) {
      toastError(e, 'Export failed');
    }
  }

  return (
    <>
      <PageHeader
        title="Quotations"
        description="Quote requests from the website. Prices are frozen at the moment the customer submitted."
        actions={
          <Button variant="outline" onClick={exportCsv}>
            <Download />
            Export CSV
          </Button>
        }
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
        sortable={['customer_name', 'total_minor', 'status', 'submitted_at']}
        searchPlaceholder="Name, email or reference…"
        onRowClick={(r) => navigate(`/quotations/${r.id}`)}
        filters={
          <>
            <FilterSelect
              label="Status"
              value={state.filters.status ?? ''}
              onChange={(v) => update({ filters: { status: v } })}
              options={QUOTATION_STATUSES.map((s) => ({ value: s, label: titleCase(s) }))}
            />
            <FilterSelect
              label="Channel"
              value={state.filters.channel ?? ''}
              onChange={(v) => update({ filters: { channel: v } })}
              options={CHANNEL_OPTIONS}
            />
            <FilterSelect
              label="Assigned"
              value={state.filters.assignedTo ?? ''}
              onChange={(v) => update({ filters: { assignedTo: v } })}
              options={[
                { value: 'unassigned', label: 'Unassigned' },
                ...(team.data ?? []).map((u) => ({ value: u.id, label: u.fullName })),
              ]}
            />
          </>
        }
        bulkActions={(ids, clear) => (
          <RequireRole role="editor">
            <Button
              size="sm"
              variant="outline"
              onClick={async () => {
                if (
                  await confirm({
                    title: `Reject ${ids.length} quotation(s)?`,
                    confirmLabel: 'Reject',
                    destructive: true,
                  })
                )
                  bulkStatus.mutate({ ids, status: 'rejected' }, { onSuccess: clear, onError: toastError });
              }}
            >
              <XCircle />
              Reject
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => bulkStatus.mutate({ ids, status: 'in_review' }, { onSuccess: clear, onError: toastError })}
            >
              <CheckCircle2 />
              Mark in review
            </Button>
          </RequireRole>
        )}
        empty={
          !state.q && !Object.keys(state.filters).length ? (
            <EmptyState
              icon={FileText}
              title="No quote requests yet"
              description="Requests from the website's quote form will appear here."
            />
          ) : undefined
        }
      />
    </>
  );
}
