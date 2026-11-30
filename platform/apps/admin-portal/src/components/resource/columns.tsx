import type { ColumnDef } from '@tanstack/react-table';
import { Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { StatusBadge } from '@/components/common/StatusBadge';
import { ago, titleCase } from '@/lib/utils';
import { type FieldSpec } from './ResourceForm';
import { type Row, type Action, raw } from './ResourcePage';

export const SLUG = /^[a-z0-9]+(-[a-z0-9]+)*$/;

export const order: FieldSpec = { name: 'sortOrder', label: 'Display order', type: 'number', int: true };

// ---------------------------------------------------------------- configs
export const del = (base: string): Action => ({
  label: 'Delete',
  icon: Trash2,
  role: 'editor',
  confirm: 'Delete this item? An admin can restore it.',
  run: (r) => raw('DELETE', `${base}/${r.id}`, { version: r.version }),
});

export const opts = (xs: readonly string[]) => xs.map((x) => ({ value: x, label: titleCase(x) }));

export const text = (k: string, header: string, cls = ''): ColumnDef<Row, unknown> => ({
  id: k,
  header,
  cell: ({ row }) => <span className={cls}>{String(row.original[k] ?? '—')}</span>,
});

export const when = (k: string, header: string): ColumnDef<Row, unknown> => ({
  id: k,
  header,
  cell: ({ row }) => (
    <span className="text-muted-foreground">
      {ago(row.original[k] ?? row.original[k.replace(/_([a-z])/g, (_, c) => c.toUpperCase())])}
    </span>
  ),
});

export const status = (k = 'status'): ColumnDef<Row, unknown> => ({
  id: k,
  header: 'Status',
  cell: ({ row }) => <StatusBadge status={String(row.original[k])} />,
});

export const bool = (k: string, header: string, yes: string, no: string): ColumnDef<Row, unknown> => ({
  id: k,
  header,
  cell: ({ row }) => (row.original[k] ? <Badge tone="success">{yes}</Badge> : <Badge>{no}</Badge>),
});
