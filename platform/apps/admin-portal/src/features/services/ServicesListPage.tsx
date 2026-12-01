import { Link, useNavigate } from 'react-router';
import type { ColumnDef } from '@tanstack/react-table';
import { Plus, Star, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterSelect } from '@/components/data-table/FilterSelect';
import { useTableState } from '@/components/data-table/useTableState';
import { EmptyState } from '@/components/common/EmptyState';
import { PageHeader } from '@/components/common/PageHeader';
import { StatusBadge } from '@/components/common/StatusBadge';
import { RequireRole } from '@/lib/auth';
import { ago } from '@/lib/utils';
import { useServices, type Service } from './api';

const columns: ColumnDef<Service, unknown>[] = [
  {
    id: 'name',
    header: 'Service',
    enableHiding: false,
    cell: ({ row }) => (
      <div className="flex items-center gap-2">
        <span className="font-medium">{row.original.name}</span>
        {row.original.isFeatured && <Star className="size-3.5 fill-warning text-warning" aria-label="Featured" />}
        {row.original.deletedAt && <StatusBadge status="archived" />}
      </div>
    ),
  },
  {
    id: 'slug',
    header: 'Slug',
    cell: ({ row }) => <code className="text-xs text-muted-foreground">/{row.original.slug}</code>,
  },
  { id: 'status', header: 'Status', cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  {
    id: 'sort_order',
    header: 'Order',
    cell: ({ row }) => <span className="tabular-nums">{row.original.sortOrder}</span>,
  },
  {
    id: 'updated_at',
    header: 'Updated',
    cell: ({ row }) => (
      <span className="text-muted-foreground">{ago(row.original.updatedAt as unknown as string)}</span>
    ),
  },
];

export function ServicesListPage() {
  const navigate = useNavigate();
  const { state, update, query } = useTableState(['status', 'featured'], { sort: 'sort_order' });
  const q = useServices(query);
  const pristine = !state.q && !Object.keys(state.filters).length;

  return (
    <>
      <PageHeader
        title="Services & pricing"
        description="What you offer, how it's priced and where it appears on the website."
        actions={
          <RequireRole role="editor">
            <Button asChild>
              <Link to="/services/new">
                <Plus />
                New service
              </Link>
            </Button>
          </RequireRole>
        }
      />
      <DataTable
        caption="Services"
        storageKey="services"
        columns={columns}
        data={q.data}
        isLoading={q.isPending}
        error={q.error}
        onRetry={() => q.refetch()}
        state={state}
        onStateChange={update}
        getRowId={(r) => r.id}
        sortable={['name', 'status', 'sort_order', 'updated_at']}
        searchPlaceholder="Search services…"
        onRowClick={(r) => navigate(`/services/${r.id}`)}
        filters={
          <>
            <FilterSelect
              label="Status"
              value={state.filters.status ?? ''}
              onChange={(v) => update({ filters: { status: v } })}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'draft', label: 'Draft' },
                { value: 'inactive', label: 'Inactive' },
              ]}
            />
            <FilterSelect
              label="Featured"
              value={state.filters.featured ?? ''}
              onChange={(v) => update({ filters: { featured: v } })}
              options={[
                { value: 'true', label: 'Featured only' },
                { value: 'false', label: 'Not featured' },
              ]}
            />
          </>
        }
        empty={
          pristine ? (
            <EmptyState
              icon={Wrench}
              title="No services yet"
              description="Add the services you offer. They appear on the website once active."
              action={
                <RequireRole role="editor">
                  <Button asChild>
                    <Link to="/services/new">
                      <Plus />
                      Add your first service
                    </Link>
                  </Button>
                </RequireRole>
              }
            />
          ) : undefined
        }
      />
    </>
  );
}
