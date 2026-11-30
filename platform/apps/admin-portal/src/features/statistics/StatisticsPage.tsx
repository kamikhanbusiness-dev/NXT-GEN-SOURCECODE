import { Badge } from '@/components/ui/badge';
import { ResourcePage } from '../../components/resource/ResourcePage';
import { order, del, text, bool } from '../../components/resource/columns';

export const StatisticsPage = () => (
  <ResourcePage
    cfg={{
      title: 'Statistics',
      description: 'Counters on the website. “Computed” values update automatically from live data.',
      path: '/admin/v1/statistics',
      sortable: ['sort_order', 'label'],
      defaultSort: 'sort_order',
      columns: [
        text('label', 'Label', 'font-medium'),
        {
          id: 'value',
          header: 'Value',
          cell: ({ row }) =>
            row.original.source === 'computed' ? (
              <Badge tone="info">{row.original.metric}</Badge>
            ) : (
              <span className="tabular-nums">
                {row.original.prefix}
                {row.original.value}
                {row.original.suffix}
              </span>
            ),
        },
        text('source', 'Source'),
        bool('isVisible', 'Visible', 'Visible', 'Hidden'),
      ],
      form: {
        // The API stores "years_since:2012"; the form edits the metric and the year separately.
        mapRow: (r) => {
          const [metric, year] = String(r.metric ?? '').split(':');
          return { ...r, metric: metric || null, sinceYear: year ? Number(year) : undefined };
        },
        toBody: ({ sinceYear, ...b }) =>
          b.source === 'manual'
            ? { ...b, metric: null }
            : { ...b, value: null, metric: b.metric === 'years_since' ? `years_since:${String(sinceYear)}` : b.metric },
        noun: 'Statistic',
        role: 'editor',
        defaults: { source: 'manual', decimals: 0, isVisible: true, sortOrder: 0 },
        fields: [
          { name: 'label', label: 'Label', type: 'text', required: true, max: 80 },
          {
            name: 'key',
            label: 'Key',
            type: 'text',
            required: true,
            pattern: /^[a-z0-9_]+$/,
            patternMessage: 'lowercase_with_underscores',
            max: 40,
          },
          {
            name: 'source',
            label: 'Source',
            type: 'select',
            required: true,
            options: [
              { value: 'manual', label: 'Manual value' },
              { value: 'computed', label: 'Computed from live data' },
            ],
          },
          {
            name: 'value',
            label: 'Value',
            type: 'number',
            required: true,
            min: 0,
            nullable: true,
            showIf: (v) => v.source === 'manual',
            hint: 'The number shown, e.g. 1200',
          },
          {
            name: 'metric',
            label: 'Live figure',
            type: 'select',
            required: true,
            nullable: true,
            showIf: (v) => v.source === 'computed',
            options: [
              { value: 'approved_reviews_count', label: 'Number of approved reviews' },
              { value: 'average_rating', label: 'Average review rating' },
              { value: 'completed_appointments', label: 'Completed bookings' },
              { value: 'accepted_quotations', label: 'Accepted quotations' },
              { value: 'years_since', label: 'Years since a year (e.g. years trading)' },
            ],
          },
          {
            name: 'sinceYear',
            label: 'Since year',
            type: 'number',
            int: true,
            required: true,
            min: 1900,
            max: new Date().getFullYear(),
            showIf: (v) => v.source === 'computed' && v.metric === 'years_since',
            hint: 'e.g. the year the business started',
          },
          { name: 'prefix', label: 'Prefix', type: 'text', max: 8, hint: 'e.g. £' },
          { name: 'suffix', label: 'Suffix', type: 'text', max: 8, hint: 'e.g. + or /5' },
          { name: 'decimals', label: 'Decimals', type: 'number', int: true, min: 0, max: 2 },
          order,
          { name: 'isVisible', label: 'Visible on the website', type: 'switch' },
        ],
      },
      actions: [del('/admin/v1/statistics')],
    }}
  />
);
