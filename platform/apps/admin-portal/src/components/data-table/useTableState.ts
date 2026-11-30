import * as React from 'react';
import { useSearchParams } from 'react-router';

// ---------------------------------------------------------------------------
// URL-synced table state: page, pageSize, q, sort, dir + arbitrary filters.
// ---------------------------------------------------------------------------
export interface TableState {
  page: number;
  pageSize: number;
  q: string;
  sort?: string;
  dir: 'asc' | 'desc';
  filters: Record<string, string>;
}

export function useTableState(
  filterKeys: string[] = [],
  defaults: Partial<Pick<TableState, 'pageSize' | 'sort' | 'dir'>> = {},
) {
  const [params, setParams] = useSearchParams();
  const state: TableState = {
    page: Math.max(1, Number(params.get('page')) || 1),
    pageSize: Number(params.get('pageSize')) || defaults.pageSize || 20,
    q: params.get('q') ?? '',
    sort: params.get('sort') ?? defaults.sort,
    dir: (params.get('dir') as 'asc' | 'desc') ?? defaults.dir ?? 'asc',
    filters: Object.fromEntries(filterKeys.map((k) => [k, params.get(k) ?? '']).filter(([, v]) => v)),
  };
  const update = React.useCallback(
    (patch: Partial<Omit<TableState, 'filters'>> & { filters?: Record<string, string> }) => {
      setParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          const set = (k: string, v: string | number | undefined) =>
            v === undefined || v === '' ? next.delete(k) : next.set(k, String(v));
          if ('page' in patch) set('page', patch.page === 1 ? undefined : patch.page);
          if ('pageSize' in patch) set('pageSize', patch.pageSize);
          if ('q' in patch) set('q', patch.q);
          if ('sort' in patch) set('sort', patch.sort);
          if ('dir' in patch) set('dir', patch.dir);
          for (const [k, v] of Object.entries(patch.filters ?? {})) set(k, v);
          // Any change other than paging returns to page 1.
          if (!('page' in patch)) next.delete('page');
          return next;
        },
        { replace: true },
      );
    },
    [setParams],
  );
  /** Query params for the API call */
  const query = {
    page: state.page,
    pageSize: state.pageSize,
    q: state.q || undefined,
    sort: state.sort,
    dir: state.dir,
    ...state.filters,
  };
  return { state, update, query };
}
