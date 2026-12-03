import * as React from 'react';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type VisibilityState,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronLeft, ChevronRight, Columns3, Search, X } from 'lucide-react';
import type { Page } from '@nxtgen/shared-types';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Input } from '@/components/ui/input';
import { NativeSelect } from '@/components/ui/native-select';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TBody, TD, TH, THead, TR } from '@/components/ui/table';
import { EmptyState } from '@/components/common/EmptyState';
import { ErrorState } from '@/components/common/ErrorState';
import { cn } from '@/lib/utils';
import { type TableState, type useTableState } from './useTableState';

// ---------------------------------------------------------------------------

export interface DataTableProps<T> {
  columns: ColumnDef<T, unknown>[];
  data: Page<T> | undefined;
  isLoading: boolean;
  error?: unknown;
  onRetry?: () => void;
  state: TableState;
  onStateChange: ReturnType<typeof useTableState>['update'];
  getRowId: (row: T) => string;
  /** Column ids that the API can sort by */
  sortable?: string[];
  searchPlaceholder?: string;
  /** Extra filter controls rendered in the toolbar */
  filters?: React.ReactNode;
  /** Shown when rows are selected; receives the selected ids and a clear() callback */
  bulkActions?: (ids: string[], clear: () => void) => React.ReactNode;
  empty?: React.ReactNode;
  onRowClick?: (row: T) => void;
  /** localStorage key for column visibility */
  storageKey: string;
  caption: string;
}

export function DataTable<T>(props: DataTableProps<T>) {
  const { columns, data, isLoading, error, state, onStateChange, sortable = [], storageKey } = props;
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [visibility, setVisibility] = React.useState<VisibilityState>(() => {
    try {
      return JSON.parse(localStorage.getItem(`table:${storageKey}`) ?? '{}');
    } catch {
      return {};
    }
  });
  React.useEffect(
    () => localStorage.setItem(`table:${storageKey}`, JSON.stringify(visibility)),
    [visibility, storageKey],
  );
  // Selection is per page/query: clear it whenever the visible result set changes.
  const filtersKey = JSON.stringify(state.filters);
  React.useEffect(() => setRowSelection({}), [state.page, state.q, filtersKey]);

  // Debounced search box (300 ms) so typing doesn't fire a request per keystroke.
  const [search, setSearch] = React.useState(state.q);
  React.useEffect(() => setSearch(state.q), [state.q]);
  React.useEffect(() => {
    if (search === state.q) return;
    const t = setTimeout(() => onStateChange({ q: search }), 300);
    return () => clearTimeout(t);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const selectColumn: ColumnDef<T, unknown> = {
    id: '__select',
    enableHiding: false,
    header: ({ table }) => (
      <Checkbox
        aria-label="Select all rows on this page"
        checked={table.getIsAllPageRowsSelected() ? true : table.getIsSomePageRowsSelected() ? 'indeterminate' : false}
        onCheckedChange={(v) => table.toggleAllPageRowsSelected(!!v)}
      />
    ),
    cell: ({ row }) => (
      <Checkbox
        aria-label="Select row"
        checked={row.getIsSelected()}
        onCheckedChange={(v) => row.toggleSelected(!!v)}
        onClick={(e) => e.stopPropagation()}
      />
    ),
  };

  const table = useReactTable({
    data: data?.items ?? [],
    columns: props.bulkActions ? [selectColumn, ...columns] : columns,
    getRowId: props.getRowId,
    getCoreRowModel: getCoreRowModel(),
    manualPagination: true,
    manualSorting: true,
    pageCount: data?.totalPages ?? -1,
    state: { rowSelection, columnVisibility: visibility },
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setVisibility,
    enableRowSelection: !!props.bulkActions,
  });

  const selectedIds = Object.keys(rowSelection).filter((k) => rowSelection[k]);
  const toggleSort = (id: string) => {
    if (state.sort !== id) onStateChange({ sort: id, dir: 'asc' });
    else if (state.dir === 'asc') onStateChange({ sort: id, dir: 'desc' });
    else onStateChange({ sort: undefined, dir: 'asc' });
  };
  const hasFilters = !!state.q || Object.keys(state.filters).length > 0;

  return (
    <div className="overflow-hidden rounded-xl border bg-card shadow-card">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b p-2.5 sm:p-3">
        <div className="relative w-full md:w-72">
          <Search
            className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={props.searchPlaceholder ?? 'Search…'}
            aria-label="Search"
            className="h-8 pr-8 pl-8"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              className="absolute top-1/2 right-1.5 grid size-5 -translate-y-1/2 animate-in place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Clear search"
            >
              <X className="size-3" />
            </button>
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          {props.filters}
          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() =>
                onStateChange({ q: '', filters: Object.fromEntries(Object.keys(state.filters).map((k) => [k, ''])) })
              }
            >
              <X />
              Reset
            </Button>
          )}
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="outline" size="sm" aria-label="Columns">
              <Columns3 />
              <span className="hidden sm:inline">Columns</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuLabel>Show columns</DropdownMenuLabel>
            {table
              .getAllLeafColumns()
              .filter((c) => c.getCanHide())
              .map((c) => (
                <DropdownMenuCheckboxItem
                  key={c.id}
                  checked={c.getIsVisible()}
                  onCheckedChange={(v) => c.toggleVisibility(!!v)}
                  onSelect={(e) => e.preventDefault()}
                >
                  {typeof c.columnDef.header === 'string' ? c.columnDef.header : c.id}
                </DropdownMenuCheckboxItem>
              ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Bulk action bar */}
      {props.bulkActions && selectedIds.length > 0 && (
        <div
          className="flex animate-in flex-wrap items-center gap-2 border-b bg-secondary/60 px-3 py-2 text-[12.5px]"
          role="region"
          aria-label="Bulk actions"
        >
          <span className="font-medium">{selectedIds.length} selected</span>
          {props.bulkActions(selectedIds, () => setRowSelection({}))}
          <Button variant="ghost" size="sm" onClick={() => setRowSelection({})}>
            Clear
          </Button>
        </div>
      )}

      {error ? (
        <ErrorState error={error} onRetry={props.onRetry} />
      ) : (
        <Table aria-busy={isLoading}>
          <caption className="sr-only">{props.caption}</caption>
          <THead>
            {table.getHeaderGroups().map((hg) => (
              <TR key={hg.id} className="hover:bg-transparent">
                {hg.headers.map((h) => {
                  const canSort = sortable.includes(h.column.id);
                  const active = state.sort === h.column.id;
                  return (
                    <TH
                      key={h.id}
                      style={{ width: h.column.id === '__select' ? 36 : undefined }}
                      aria-sort={active ? (state.dir === 'asc' ? 'ascending' : 'descending') : undefined}
                    >
                      {canSort ? (
                        <button
                          type="button"
                          className={cn(
                            '-ml-1 inline-flex items-center gap-1 rounded px-1 transition-colors hover:text-foreground',
                            active && 'text-foreground',
                          )}
                          onClick={() => toggleSort(h.column.id)}
                        >
                          {flexRender(h.column.columnDef.header, h.getContext())}
                          {active ? (
                            state.dir === 'asc' ? (
                              <ArrowUp className="size-3.5" />
                            ) : (
                              <ArrowDown className="size-3.5" />
                            )
                          ) : (
                            <ArrowUpDown className="size-3.5 opacity-40" />
                          )}
                        </button>
                      ) : (
                        flexRender(h.column.columnDef.header, h.getContext())
                      )}
                    </TH>
                  );
                })}
              </TR>
            ))}
          </THead>
          <TBody>
            {isLoading && !data
              ? Array.from({ length: 6 }).map((_, i) => (
                  <TR key={i} className="hover:bg-transparent">
                    {table.getVisibleLeafColumns().map((c, j) => (
                      <TD key={c.id}>
                        <Skeleton
                          className="h-3.5"
                          style={{ width: `${[70, 45, 60, 35, 55][(i + j) % 5]}%`, animationDelay: `${i * 80}ms` }}
                        />
                      </TD>
                    ))}
                  </TR>
                ))
              : table.getRowModel().rows.map((row) => (
                  <TR
                    key={row.id}
                    data-state={row.getIsSelected() ? 'selected' : undefined}
                    className={cn('animate-in', props.onRowClick && 'cursor-pointer')}
                    onClick={props.onRowClick ? () => props.onRowClick!(row.original) : undefined}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <TD key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</TD>
                    ))}
                  </TR>
                ))}
          </TBody>
        </Table>
      )}

      {!isLoading &&
        !error &&
        data &&
        data.items.length === 0 &&
        (props.empty ?? (
          <EmptyState
            title={hasFilters ? 'No results match your filters' : 'Nothing here yet'}
            description={hasFilters ? 'Try a different search or reset the filters.' : undefined}
          />
        ))}

      {/* Pagination */}
      {data && data.total > 0 && (
        <div className="flex items-center justify-between gap-2 border-t px-3 py-2 text-[12px]">
          <p className="text-muted-foreground tabular-nums" aria-live="polite">
            {(data.page - 1) * data.pageSize + 1}–{Math.min(data.page * data.pageSize, data.total)} of {data.total}
          </p>
          <div className="flex items-center gap-2">
            <label className="hidden items-center gap-2 text-muted-foreground sm:flex">
              Rows
              <NativeSelect
                className="h-7 w-[68px] text-[12px]"
                value={state.pageSize}
                onChange={(e) => onStateChange({ pageSize: Number(e.target.value) })}
              >
                {[10, 20, 50, 100].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </NativeSelect>
            </label>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Previous page"
              disabled={state.page <= 1}
              onClick={() => onStateChange({ page: state.page - 1 })}
            >
              <ChevronLeft />
            </Button>
            <span className="min-w-10 text-center text-muted-foreground tabular-nums">
              {data.page} / {data.totalPages}
            </span>
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Next page"
              disabled={state.page >= data.totalPages}
              onClick={() => onStateChange({ page: state.page + 1 })}
            >
              <ChevronRight />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
