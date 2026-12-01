import { ResourcePage } from '../../components/resource/ResourcePage';
import { areas } from '../../components/resource/option-loaders';
import { SLUG, order, del, opts, text, bool } from '../../components/resource/columns';

export const AreasPage = () => (
  <ResourcePage
    cfg={{
      title: 'Service areas',
      description: 'Regions, towns and postcode districts you cover. Each active area gets its own SEO page.',
      path: '/admin/v1/service-areas',
      sortable: ['sort_order', 'name', 'kind'],
      defaultSort: 'sort_order',
      columns: [
        text('name', 'Area', 'font-medium'),
        text('kind', 'Type'),
        {
          id: 'postcodes',
          header: 'Postcodes',
          cell: ({ row }) => <span className="text-xs">{(row.original.postcodePrefixes ?? []).join(', ') || '—'}</span>,
        },
        bool('isActive', 'Active', 'Active', 'Inactive'),
      ],
      form: {
        noun: 'Area',
        role: 'editor',
        defaults: { kind: 'zone', isActive: true, sortOrder: 0 },
        fields: [
          { name: 'name', label: 'Name', type: 'text', required: true, max: 120 },
          {
            name: 'slug',
            label: 'URL slug',
            type: 'text',
            required: true,
            pattern: SLUG,
            patternMessage: 'lowercase-with-hyphens',
            slugFrom: 'name',
            max: 80,
          },
          {
            name: 'kind',
            label: 'Type',
            type: 'select',
            required: true,
            options: opts(['region', 'city', 'zone', 'postcode_district']),
          },
          { name: 'parentId', label: 'Inside', type: 'select', options: areas, nullable: true },
          {
            name: 'postcodePrefixes',
            label: 'Postcode districts',
            type: 'lines',
            upper: true,
            maxLines: 100,
            linePattern: /^[A-Z]{1,2}([0-9][A-Z0-9]?)?$/,
            lineMessage: 'use a postcode district like NG1 or NG10 (no full postcodes)',
            hint: 'One per line, e.g. NG1, NG10 (NG1 does not match NG10)',
          },
          {
            name: 'intro',
            label: 'Intro (unique copy for the area page)',
            type: 'textarea',
            max: 5000,
            hint: 'Write something specific to this town: Google ignores copy-pasted area pages.',
          },
          order,
          { name: 'isActive', label: 'Active', type: 'switch' },
        ],
      },
      actions: [del('/admin/v1/service-areas')],
    }}
  />
);
