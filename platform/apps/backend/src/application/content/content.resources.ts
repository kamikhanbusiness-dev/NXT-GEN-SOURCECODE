import type { AdminRole } from '@nxtgen/shared-types';

/**
 * Declarative registry for "simple" content resources. One generic store, use case and
 * controller factory serve all of them with identical semantics: pagination, search,
 * optimistic locking, soft delete, audit (DB trigger), RBAC.
 */
export interface ResourceDef {
  /** URL segment under /admin/v1 */
  path: string;
  table:
    | 'testimonials'
    | 'faqs'
    | 'faq_categories'
    | 'statistics'
    | 'service_categories'
    | 'service_areas'
    | 'redirects'
    | 'reviews'
    | 'projects';
  label: string;
  writeRole: AdminRole;
  softDelete: boolean;
  /** snake_case columns searched with ILIKE (or 'search' tsvector for FAQs) */
  searchable: string[];
  fullText?: string;
  sortable: string[];
  defaultSort: string;
  defaultDir?: 'asc' | 'desc';
  /** camelCase query param → snake_case column equality filters */
  filters: Record<string, string>;
  jsonColumns: string[];
  /** Columns never accepted from clients */
  readOnly?: string[];
}

export const RESOURCES = {
  testimonials: {
    path: 'testimonials',
    table: 'testimonials',
    label: 'Testimonial',
    writeRole: 'editor',
    softDelete: true,
    searchable: ['author_name', 'quote', 'location'],
    sortable: ['sort_order', 'created_at', 'author_name'],
    defaultSort: 'sort_order',
    filters: { serviceId: 'service_id', isPublished: 'is_published' },
    jsonColumns: [],
  },
  faqCategories: {
    path: 'faq-categories',
    table: 'faq_categories',
    label: 'FAQ category',
    writeRole: 'editor',
    softDelete: true,
    searchable: ['name'],
    sortable: ['sort_order', 'name'],
    defaultSort: 'sort_order',
    filters: { isPublished: 'is_published' },
    jsonColumns: [],
  },
  faqs: {
    path: 'faqs',
    table: 'faqs',
    label: 'FAQ',
    writeRole: 'editor',
    softDelete: true,
    searchable: ['question'],
    fullText: 'search',
    sortable: ['sort_order', 'created_at', 'question'],
    defaultSort: 'sort_order',
    filters: { categoryId: 'category_id', serviceId: 'service_id', status: 'status' },
    jsonColumns: [],
    readOnly: ['search'],
  },
  statistics: {
    path: 'statistics',
    table: 'statistics',
    label: 'Statistic',
    writeRole: 'editor',
    softDelete: true,
    searchable: ['label', 'key'],
    sortable: ['sort_order', 'label'],
    defaultSort: 'sort_order',
    filters: {},
    jsonColumns: [],
  },
  serviceCategories: {
    path: 'service-categories',
    table: 'service_categories',
    label: 'Service category',
    writeRole: 'editor',
    softDelete: true,
    searchable: ['name'],
    sortable: ['sort_order', 'name'],
    defaultSort: 'sort_order',
    filters: {},
    jsonColumns: [],
  },
  serviceAreas: {
    path: 'service-areas',
    table: 'service_areas',
    label: 'Service area',
    writeRole: 'editor',
    softDelete: true,
    searchable: ['name', 'slug'],
    sortable: ['sort_order', 'name', 'kind'],
    defaultSort: 'sort_order',
    filters: { parentId: 'parent_id' },
    jsonColumns: ['seo'],
  },
  reviews: {
    path: 'reviews',
    table: 'reviews',
    label: 'Review',
    writeRole: 'editor',
    softDelete: true,
    searchable: ['author_name', 'body', 'title'],
    sortable: ['submitted_at', 'rating', 'status'],
    defaultSort: 'submitted_at',
    defaultDir: 'desc',
    filters: { status: 'status', serviceId: 'service_id', isSpam: 'is_spam' },
    jsonColumns: [],
    readOnly: ['status', 'is_spam', 'spam_score', 'spam_reasons', 'moderated_by', 'moderated_at', 'ip_hash'],
  },
  redirects: {
    path: 'redirects',
    table: 'redirects',
    label: 'Redirect',
    writeRole: 'admin',
    softDelete: true,
    searchable: ['from_path', 'to_path', 'note'],
    sortable: ['from_path', 'created_at', 'status_code'],
    defaultSort: 'from_path',
    filters: {},
    jsonColumns: [],
  },
  projects: {
    path: 'projects',
    table: 'projects',
    label: 'Project',
    writeRole: 'editor',
    softDelete: true,
    searchable: ['title', 'location', 'category', 'system_details'],
    sortable: ['sort_order', 'completed_on', 'created_at', 'title'],
    defaultSort: 'sort_order',
    filters: { isPublished: 'is_published', isFeatured: 'is_featured', category: 'category', serviceId: 'service_id' },
    jsonColumns: ['images'],
  },
} as const satisfies Record<string, ResourceDef>;

export type ResourceKey = keyof typeof RESOURCES;
