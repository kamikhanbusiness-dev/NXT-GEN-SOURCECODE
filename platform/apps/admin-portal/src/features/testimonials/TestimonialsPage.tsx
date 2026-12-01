import { ResourcePage } from '../../components/resource/ResourcePage';
import { services } from '../../components/resource/option-loaders';
import { order, del, text, bool } from '../../components/resource/columns';

export const TestimonialsPage = () => (
  <ResourcePage
    cfg={{
      title: 'Testimonials',
      description: 'Hand-picked customer quotes. Featured ones show on the home page.',
      path: '/admin/v1/testimonials',
      sortable: ['sort_order', 'author_name', 'created_at'],
      defaultSort: 'sort_order',
      columns: [
        text('authorName', 'Author', 'font-medium'),
        text('location', 'Location'),
        {
          id: 'quote',
          header: 'Quote',
          cell: ({ row }) => <p className="line-clamp-2 max-w-md text-sm">{row.original.quote}</p>,
        },
        bool('isFeatured', 'Featured', 'Featured', '—'),
        bool('isPublished', 'Published', 'Published', 'Hidden'),
      ],
      filters: [
        {
          key: 'isPublished',
          label: 'Published',
          options: [
            { value: 'true', label: 'Published' },
            { value: 'false', label: 'Hidden' },
          ],
        },
      ],
      form: {
        noun: 'Testimonial',
        role: 'editor',
        defaults: { isPublished: true, sortOrder: 0 },
        fields: [
          { name: 'authorName', label: 'Author', type: 'text', required: true, max: 120 },
          { name: 'location', label: 'Location', type: 'text', max: 120 },
          {
            name: 'authorTitle',
            label: 'Job / context',
            type: 'text',
            max: 120,
            hint: 'e.g. Loft conversion · wall split',
          },
          { name: 'company', label: 'Company', type: 'text', max: 120 },
          {
            name: 'quote',
            label: 'Quote',
            type: 'textarea',
            required: true,
            min: 5,
            max: 2000,
            hint: 'The customer’s own words.',
          },
          { name: 'rating', label: 'Rating', type: 'rating', nullable: true },
          { name: 'serviceId', label: 'Service', type: 'select', options: services, nullable: true },
          { name: 'avatarUrl', label: 'Photo URL', type: 'text', url: true, nullable: true },
          order,
          { name: 'isFeatured', label: 'Featured on home page', type: 'switch' },
          { name: 'isPublished', label: 'Published', type: 'switch' },
        ],
      },
      actions: [del('/admin/v1/testimonials')],
    }}
  />
);
