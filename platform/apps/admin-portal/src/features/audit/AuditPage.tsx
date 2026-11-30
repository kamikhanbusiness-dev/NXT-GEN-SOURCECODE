import { Badge } from '@/components/ui/badge';
import { dateTime } from '@/lib/utils';
import { ResourcePage } from '../../components/resource/ResourcePage';
import { text } from '../../components/resource/columns';

export const AuditPage = () => (
  <ResourcePage
    cfg={{
      title: 'Audit log',
      description: 'Every admin change, recorded by the database. It cannot be edited or deleted.',
      path: '/admin/v1/audit-logs',
      cursor: true,
      sortable: [],
      columns: [
        {
          id: 'when',
          header: 'When',
          cell: ({ row }) => <span className="tabular-nums">{dateTime(row.original.occurredAt)}</span>,
        },
        text('actorEmail', 'Who'),
        { id: 'action', header: 'Action', cell: ({ row }) => <Badge>{row.original.action}</Badge> },
        text('tableName', 'Table', 'font-mono text-xs'),
        {
          id: 'fields',
          header: 'Changed',
          cell: ({ row }) => (
            <span className="text-xs text-muted-foreground">{(row.original.changedFields ?? []).join(', ')}</span>
          ),
        },
      ],
    }}
  />
);
