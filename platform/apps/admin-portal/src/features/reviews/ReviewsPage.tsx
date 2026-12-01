import { Check, ShieldAlert, Star, X } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { raw, ResourcePage } from '../../components/resource/ResourcePage';
import { services } from '../../components/resource/option-loaders';
import { opts, when, status } from '../../components/resource/columns';

export const ReviewsPage = () => (
  <ResourcePage
    cfg={{
      title: 'Reviews',
      description: 'Moderation queue. Approved reviews feed the rating shown on the website.',
      path: '/admin/v1/reviews',
      sortable: ['submitted_at', 'rating', 'status'],
      defaultSort: 'submitted_at',
      defaultDir: 'desc',
      columns: [
        {
          id: 'author',
          header: 'Author',
          cell: ({ row }) => (
            <div>
              <p className="font-medium">{row.original.authorName}</p>
              <p className="text-xs text-muted-foreground">{row.original.source}</p>
            </div>
          ),
        },
        {
          id: 'rating',
          header: 'Rating',
          cell: ({ row }) => (
            <span className="flex items-center gap-1 tabular-nums">
              <Star className="size-3.5 fill-warning text-warning" />
              {row.original.rating}
            </span>
          ),
        },
        {
          id: 'body',
          header: 'Review',
          cell: ({ row }) => <p className="line-clamp-2 max-w-md text-sm">{row.original.body}</p>,
        },
        {
          id: 'spam',
          header: 'Spam',
          cell: ({ row }) =>
            row.original.isSpam ? (
              <Badge tone="danger" title={(row.original.spamReasons ?? []).join(', ')}>
                Spam {Math.round(row.original.spamScore * 100)}%
              </Badge>
            ) : null,
        },
        status(),
        when('submitted_at', 'Received'),
      ],
      filters: [
        { key: 'status', label: 'Status', options: opts(['pending', 'approved', 'rejected']) },
        {
          key: 'isSpam',
          label: 'Spam',
          options: [
            { value: 'true', label: 'Spam' },
            { value: 'false', label: 'Not spam' },
          ],
        },
      ],
      form: {
        noun: 'Review',
        role: 'editor',
        defaults: { source: 'google', rating: 5 },
        fields: [
          { name: 'authorName', label: 'Author', type: 'text', required: true, max: 120 },
          { name: 'authorLocation', label: 'Location', type: 'text', max: 120 },
          { name: 'rating', label: 'Rating', type: 'rating', required: true },
          {
            name: 'source',
            label: 'Source',
            type: 'select',
            options: opts(['website', 'google', 'facebook', 'checkatrade', 'trustpilot', 'other']),
          },
          { name: 'title', label: 'Title', type: 'text', max: 160, wide: true },
          { name: 'body', label: 'Review', type: 'textarea', required: true, max: 5000 },
          { name: 'serviceId', label: 'Service', type: 'select', options: services, nullable: true },
          {
            name: 'externalUrl',
            label: 'Link to original',
            type: 'text',
            url: true,
            nullable: true,
            hint: 'Imported reviews (e.g. Google)',
          },
          {
            name: 'authorEmail',
            label: 'Author email',
            type: 'text',
            email: true,
            nullable: true,
            hint: 'Never shown publicly',
          },
        ],
      },
      actions: [
        {
          label: 'Approve',
          icon: Check,
          role: 'editor',
          show: (r) => r.status !== 'approved',
          run: (r) =>
            raw('POST', `/admin/v1/reviews/${r.id}/moderate`, {
              version: r.version,
              status: 'approved',
              isSpam: false,
            }),
        },
        {
          label: 'Reject',
          icon: X,
          role: 'editor',
          show: (r) => r.status !== 'rejected',
          run: (r) =>
            raw('POST', `/admin/v1/reviews/${r.id}/moderate`, {
              version: r.version,
              status: 'rejected',
              rejectionReason: 'Not suitable',
            }),
        },
        {
          label: 'Spam',
          icon: ShieldAlert,
          role: 'editor',
          show: (r) => !r.isSpam,
          run: (r) =>
            raw('POST', `/admin/v1/reviews/${r.id}/moderate`, {
              version: r.version,
              status: 'rejected',
              isSpam: true,
              rejectionReason: 'Spam',
            }),
        },
      ],
    }}
  />
);
