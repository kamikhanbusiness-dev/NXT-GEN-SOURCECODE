/** Mirrors Postgres enums/check constraints. Keep in sync with supabase/migrations. */

/**
 * Rank-based roles. `worker` (field engineer) ranks below `viewer`, so it is shut out of every module
 * except their own scheduled visits. The Sales "Owner" is any role ≥ `admin` (SALES_OWNER_ROLE).
 */
export const ADMIN_ROLES = ['worker', 'viewer', 'editor', 'admin', 'super_admin'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];
export const ROLE_RANK: Record<AdminRole, number> = { worker: 5, viewer: 10, editor: 20, admin: 30, super_admin: 40 };
/** Minimum role that runs Sales (quotations, leads, scheduling and assigning visits). */
export const SALES_OWNER_ROLE: AdminRole = 'admin';

/**
 * The two kinds of user people can be given (migration 0013). `super_admin` is shown as "Owner";
 * viewer / editor / admin are internal permission thresholds that nobody is assigned.
 */
export const ASSIGNABLE_ROLES = ['worker', 'super_admin'] as const satisfies readonly AdminRole[];
export type AssignableRole = (typeof ASSIGNABLE_ROLES)[number];
export const ROLE_LABEL: Record<AdminRole, string> = {
  worker: 'Worker',
  viewer: 'Owner',
  editor: 'Owner',
  admin: 'Owner',
  super_admin: 'Owner',
};
export const hasRole = (actual: AdminRole | null | undefined, required: AdminRole): boolean =>
  !!actual && ROLE_RANK[actual] >= ROLE_RANK[required];

export const SERVICE_STATUSES = ['draft', 'active', 'inactive'] as const;
export type ServiceStatus = (typeof SERVICE_STATUSES)[number];

export const PUBLISH_STATUSES = ['draft', 'published', 'archived'] as const;
export type PublishStatus = (typeof PUBLISH_STATUSES)[number];

export const PRICE_UNITS = ['fixed', 'from', 'per_unit', 'per_hour', 'per_day', 'per_kw', 'per_room'] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];

/** Sales: quotations, leads and the visits scheduled from them (see docs/SALES-REVAMP-SPEC.md). */
export const QUOTATION_STATUSES = ['new', 'scheduled', 'rejected', 'expired'] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];
/** website_quote = the website's instant quote wizard; form = a Form designer form. */
export const QUOTATION_SOURCES = ['website_quote', 'form'] as const;
export type QuotationSource = (typeof QUOTATION_SOURCES)[number];

export const LEAD_STATUSES = ['new', 'contacted', 'visit_scheduled', 'not_interested'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export const LEAD_SOURCES = ['contact_form', 'callback', 'estimate_email', 'manual'] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const VISIT_STATUSES = ['scheduled', 'done'] as const;
export type VisitStatus = (typeof VISIT_STATUSES)[number];
export const VISIT_SOURCES = ['quotation', 'lead'] as const;
export type VisitSource = (typeof VISIT_SOURCES)[number];
/** What the customer decided after a done visit. Recorded by the Owner, and can change later. */
export const VISIT_OUTCOMES = ['won', 'lost', 'no_decision'] as const;
export type VisitOutcome = (typeof VISIT_OUTCOMES)[number];
export const LOST_REASONS = [
  'price',
  'went_elsewhere',
  'not_going_ahead',
  'no_response',
  'not_suitable',
  'other',
] as const;
export type LostReason = (typeof LOST_REASONS)[number];

export const SALES_ACTIVITY_KINDS = ['note', 'call', 'email', 'status_change', 'assignment', 'system'] as const;
export type SalesActivityKind = (typeof SALES_ACTIVITY_KINDS)[number];
/** Kinds a person can add by hand (the rest are written by the system). */
export const MANUAL_ACTIVITY_KINDS = ['note', 'call', 'email'] as const;
export type ManualActivityKind = (typeof MANUAL_ACTIVITY_KINDS)[number];

export const REVIEW_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const AREA_KINDS = ['region', 'city', 'zone', 'postcode_district'] as const;
export type AreaKind = (typeof AREA_KINDS)[number];

export const SECTION_TYPES = [
  'hero',
  'banner',
  'features',
  'services',
  'cta',
  'statistics',
  'testimonials',
  'reviews',
  'faq',
  'areas',
  'brands',
  'gallery',
  'rich_text',
  'custom',
] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export const STATISTIC_METRICS = ['approved_reviews_count', 'average_rating', 'completed_visits'] as const;
