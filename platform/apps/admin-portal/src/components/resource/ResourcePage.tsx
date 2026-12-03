/**
 * Config-driven list pages for the remaining modules. Every page gets the full DataTable
 * (server pagination, search, filters, column visibility) plus per-row actions that call
 * the module's real endpoints. Create/edit forms for these follow the Services pattern.
 */
import * as React from 'react';
import { useNavigate } from 'react-router';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ColumnDef } from '@tanstack/react-table';
import { toast } from 'sonner';
import { Plus } from 'lucide-react';
import type { AdminRole, Page } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { DataTable } from '@/components/data-table/DataTable';
import { FilterSelect } from '@/components/data-table/FilterSelect';
import { useTableState } from '@/components/data-table/useTableState';
import { PageHeader } from '@/components/common/PageHeader';
import { toastError } from '@/lib/toast-error';
import { useConfirm } from '@/components/common/ConfirmDialog';
import { call, client } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { ResourceForm, type FieldSpec } from './ResourceForm';

/** Rows of config-driven resources: shape defined by each module's column config, not statically. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- config-driven rows (see ResourceConfig.columns)
export type Row = Record<string, any> & { id: string; version: number };

export type Action = {
  label: string;
  icon: React.ElementType;
  role: AdminRole;
  show?: (r: Row) => boolean;
  confirm?: string;
  run: (r: Row) => Promise<unknown>;
};

interface ResourceConfig {
  title: string;
  description: string;
  /** API list path (GET), e.g. /admin/v1/testimonials */
  path: string;
  columns: ColumnDef<Row, unknown>[];
  sortable: string[];
  defaultSort?: string;
  defaultDir?: 'asc' | 'desc';
  filters?: { key: string; label: string; options: { value: string; label: string }[] }[];
  actions?: Action[];
  detailPath?: (r: Row) => string;
  /** Non-paged endpoints (users) are wrapped into a single page */
  unpaged?: boolean;
  /** Cursor-paginated endpoints (audit log) */
  cursor?: boolean;
  /** Create/edit dialog. Row click opens edit when there is no detailPath. */
  form?: {
    noun: string;
    fields: FieldSpec[];
    role: AdminRole;
    /** POST target; false = no create */
    createPath?: string | false;
    /** PATCH target; defaults to `${path}/${id}` */
    updatePath?: (r: Row) => string;
    defaults?: Record<string, unknown>;
    /** Adapt API rows to form field names */
    mapRow?: (r: Row) => Row;
    /** Rules across several fields, e.g. “email or phone” */
    validate?: (values: Record<string, unknown>, mode: 'create' | 'edit') => Record<string, string>;
    /** Adapt form values to the API body (e.g. select strings → numbers) */
    toBody?: (b: Record<string, unknown>) => Record<string, unknown>;
  };
}

export const raw = async (
  method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
  path: string,
  body?: unknown,
  query?: Record<string, unknown>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- generic path for config-driven endpoints (typed client needs literal paths)
) => call(() => (client as any)[method](path, { params: { query }, body }));

export function ResourcePage({ cfg }: { cfg: ResourceConfig }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const confirm = useConfirm();
  const { can } = useAuth();
  const { state, update, query } = useTableState(cfg.filters?.map((f) => f.key) ?? [], {
    sort: cfg.defaultSort,
    dir: cfg.defaultDir,
  });
  const q = useQuery({
    queryKey: [cfg.path, query],
    placeholderData: keepPreviousData,
    queryFn: async (): Promise<Page<Row>> => {
      if (cfg.unpaged) {
        const items = (await raw('GET', cfg.path)) as Row[];
        return { items, page: 1, pageSize: items.length || 1, total: items.length, totalPages: 1 };
      }
      if (cfg.cursor) {
        const r = (await raw('GET', cfg.path, undefined, { limit: state.pageSize })) as { items: Row[] };
        return { items: r.items, page: 1, pageSize: state.pageSize, total: r.items.length, totalPages: 1 };
      }
      return (await raw('GET', cfg.path, undefined, query)) as Page<Row>;
    },
  });
  const act = useMutation({
    mutationFn: (a: { action: Action; row: Row }) => a.action.run(a.row),
    onSuccess: (_, a) => {
      void qc.invalidateQueries({ queryKey: [cfg.path] });
      toast.success(`${a.action.label}: done`);
    },
    onError: toastError,
  });

  const [editing, setEditing] = React.useState<Row | 'new' | null>(null);
  const canEdit = !!cfg.form && can(cfg.form.role);
  const save = async (values: Record<string, unknown>) => {
    const body = cfg.form!.toBody ? cfg.form!.toBody(values) : values;
    const row = editing === 'new' ? null : editing;
    if (row) await raw('PATCH', cfg.form!.updatePath?.(row) ?? `${cfg.path}/${row.id}`, body);
    else await raw('POST', (cfg.form!.createPath as string) ?? cfg.path, body);
    await qc.invalidateQueries({ queryKey: [cfg.path] });
    toast.success(`${cfg.form!.noun} ${row ? 'saved' : 'created'}`);
  };

  const actions = (cfg.actions ?? []).filter((a) => can(a.role));
  const columns: ColumnDef<Row, unknown>[] = actions.length
    ? [
        ...cfg.columns,
        {
          id: '__actions',
          header: '',
          enableHiding: false,
          cell: ({ row }) => (
            <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
              {actions
                .filter((a) => !a.show || a.show(row.original))
                .map((a) => (
                  <Button
                    key={a.label}
                    variant="ghost"
                    size="sm"
                    aria-label={a.label}
                    className={a.label === 'Delete' ? 'hover:bg-destructive/8 hover:text-destructive' : undefined}
                    disabled={act.isPending}
                    onClick={async () => {
                      if (
                        a.confirm &&
                        !(await confirm({ title: a.confirm, confirmLabel: a.label, destructive: a.label === 'Delete' }))
                      )
                        return;
                      act.mutate({ action: a, row: row.original });
                    }}
                  >
                    <a.icon />
                    <span className="hidden sm:inline">{a.label}</span>
                  </Button>
                ))}
            </div>
          ),
        },
      ]
    : cfg.columns;

  return (
    <>
      <PageHeader
        title={cfg.title}
        description={cfg.description}
        actions={
          canEdit &&
          cfg.form!.createPath !== false && (
            <Button onClick={() => setEditing('new')}>
              <Plus />
              New {cfg.form!.noun.toLowerCase()}
            </Button>
          )
        }
      />
      <DataTable
        caption={cfg.title}
        storageKey={cfg.path}
        columns={columns}
        data={q.data}
        isLoading={q.isPending}
        error={q.error}
        onRetry={() => q.refetch()}
        state={state}
        onStateChange={update}
        getRowId={(r) => String(r.id)}
        sortable={cfg.sortable}
        onRowClick={cfg.detailPath ? (r) => navigate(cfg.detailPath!(r)) : cfg.form ? (r) => setEditing(r) : undefined}
        filters={cfg.filters?.map((f) => (
          <FilterSelect
            key={f.key}
            label={f.label}
            value={state.filters[f.key] ?? ''}
            onChange={(v) => update({ filters: { [f.key]: v } })}
            options={f.options}
          />
        ))}
      />
      {cfg.form && editing && (
        <ResourceForm
          open
          title={editing === 'new' ? `New ${cfg.form.noun.toLowerCase()}` : `Edit ${cfg.form.noun.toLowerCase()}`}
          fields={cfg.form.fields}
          row={editing === 'new' ? undefined : cfg.form.mapRow ? cfg.form.mapRow(editing) : editing}
          defaults={cfg.form.defaults}
          readOnly={!canEdit}
          validate={cfg.form.validate}
          onClose={() => setEditing(null)}
          onSubmit={save}
        />
      )}
    </>
  );
}
