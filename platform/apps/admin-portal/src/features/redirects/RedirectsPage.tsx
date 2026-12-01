import { ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { ResourcePage } from '@/components/resource/ResourcePage';
import { bool, del, when } from '@/components/resource/columns';

/** Old addresses → new ones (keeps Google rankings and old links working after pages move). */
export const RedirectsPage = () => (
  <ResourcePage
    cfg={{
      title: 'Redirects',
      description:
        'Send visitors from an old address to a new one. Use a permanent (301) redirect when a page has moved for good.',
      path: '/admin/v1/redirects',
      sortable: ['from_path', 'status_code', 'created_at'],
      defaultSort: 'from_path',
      columns: [
        {
          id: 'from_path',
          header: 'From → to',
          cell: ({ row }) => (
            <span className="flex min-w-0 items-center gap-2 font-mono text-[12.5px]">
              <span className="truncate">{row.original.fromPath}</span>
              <ArrowRight className="size-3.5 shrink-0 text-muted-foreground" aria-label="to" />
              <span className="truncate text-muted-foreground">{row.original.toPath}</span>
            </span>
          ),
        },
        {
          id: 'status_code',
          header: 'Type',
          cell: ({ row }) => (
            <Badge tone={row.original.statusCode === 301 || row.original.statusCode === 308 ? 'info' : 'neutral'}>
              {row.original.statusCode === 301 || row.original.statusCode === 308 ? 'Permanent' : 'Temporary'} ·{' '}
              {row.original.statusCode}
            </Badge>
          ),
        },
        bool('isActive', 'Status', 'Active', 'Off'),
        when('created_at', 'Added'),
      ],
      form: {
        noun: 'Redirect',
        role: 'admin',
        defaults: { statusCode: '301', isActive: true },
        mapRow: (r) => ({ ...r, statusCode: String(r.statusCode) }),
        toBody: (b) => ({ ...b, statusCode: b.statusCode ? Number(b.statusCode) : undefined }),
        fields: [
          {
            name: 'fromPath',
            label: 'Old address',
            type: 'text',
            required: true,
            max: 300,
            pattern: /^\/[^\s?#]*$/,
            patternMessage: 'Start with / and leave out the domain, e.g. /old-page',
            hint: 'e.g. /air-con-nottingham',
          },
          {
            name: 'toPath',
            label: 'New address',
            type: 'text',
            required: true,
            max: 500,
            pattern: /^(\/[^\s]*|https?:\/\/[^\s]+)$/,
            patternMessage: 'Use a path like /services or a full https:// URL',
          },
          {
            name: 'statusCode',
            label: 'Type',
            type: 'select',
            required: true,
            options: [
              { value: '301', label: 'Permanent (301): the page moved for good' },
              { value: '302', label: 'Temporary (302): it will come back' },
            ],
          },
          {
            name: 'note',
            label: 'Note',
            type: 'text',
            max: 200,
            wide: true,
            hint: 'Why it exists, e.g. “Old WordPress URL”.',
          },
          { name: 'isActive', label: 'Active', type: 'switch' },
        ],
      },
      actions: [del('/admin/v1/redirects')],
    }}
  />
);
