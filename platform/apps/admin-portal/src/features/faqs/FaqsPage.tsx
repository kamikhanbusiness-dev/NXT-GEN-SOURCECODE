import { ResourcePage } from '../../components/resource/ResourcePage';
import { services, faqCategories } from '../../components/resource/option-loaders';
import { order, del, opts, text, status } from '../../components/resource/columns';

export const FaqsPage = () => (
  <ResourcePage
    cfg={{
      title: 'FAQs',
      description: 'Search uses full-text matching on questions and answers.',
      path: '/admin/v1/faqs',
      sortable: ['sort_order', 'question', 'created_at'],
      defaultSort: 'sort_order',
      columns: [
        {
          id: 'question',
          header: 'Question',
          cell: ({ row }) => <p className="max-w-lg font-medium">{row.original.question}</p>,
        },
        status(),
        text('sortOrder', 'Order', 'tabular-nums'),
      ],
      filters: [{ key: 'status', label: 'Status', options: opts(['draft', 'published', 'archived']) }],
      form: {
        noun: 'FAQ',
        role: 'editor',
        defaults: { status: 'draft', sortOrder: 0 },
        fields: [
          { name: 'question', label: 'Question', type: 'text', required: true, min: 5, max: 300, wide: true },
          { name: 'answer', label: 'Answer', type: 'textarea', required: true, max: 5000 },
          { name: 'categoryId', label: 'Category', type: 'select', options: faqCategories, nullable: true },
          { name: 'serviceId', label: 'Also show on service', type: 'select', options: services, nullable: true },
          {
            name: 'status',
            label: 'Status',
            type: 'select',
            required: true,
            options: opts(['draft', 'published', 'archived']),
          },
          order,
        ],
      },
      actions: [del('/admin/v1/faqs')],
    }}
  />
);
