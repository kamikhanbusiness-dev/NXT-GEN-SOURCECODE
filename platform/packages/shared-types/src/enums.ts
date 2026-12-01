/** Mirrors Postgres enums/check constraints. Keep in sync with supabase/migrations. */

export const ADMIN_ROLES = ['viewer', 'editor', 'admin', 'super_admin'] as const;
export type AdminRole = (typeof ADMIN_ROLES)[number];
export const ROLE_RANK: Record<AdminRole, number> = { viewer: 10, editor: 20, admin: 30, super_admin: 40 };
export const hasRole = (actual: AdminRole | null | undefined, required: AdminRole): boolean =>
  !!actual && ROLE_RANK[actual] >= ROLE_RANK[required];

export const SERVICE_STATUSES = ['draft', 'active', 'inactive'] as const;
export type ServiceStatus = (typeof SERVICE_STATUSES)[number];

export const PUBLISH_STATUSES = ['draft', 'published', 'archived'] as const;
export type PublishStatus = (typeof PUBLISH_STATUSES)[number];

export const PRICE_UNITS = ['fixed', 'from', 'per_unit', 'per_hour', 'per_day', 'per_kw', 'per_room'] as const;
export type PriceUnit = (typeof PRICE_UNITS)[number];

export const QUOTATION_STATUSES = ['new', 'in_review', 'quoted', 'accepted', 'rejected', 'expired'] as const;
export type QuotationStatus = (typeof QUOTATION_STATUSES)[number];
/** Allowed transitions. `expired` is set by the nightly job, but admins may also expire manually. */
export const QUOTATION_TRANSITIONS: Record<QuotationStatus, readonly QuotationStatus[]> = {
  new: ['in_review', 'rejected', 'expired'],
  in_review: ['quoted', 'rejected', 'expired', 'new'],
  quoted: ['accepted', 'rejected', 'expired', 'in_review'],
  accepted: [],
  rejected: ['in_review'],
  expired: ['in_review'],
};
/** Where a quotation came from (DB check constraint quotations_channel_check). */
export const QUOTATION_CHANNELS = [
  'website_quote',
  'quote_form',
  'phone',
  'email',
  'referral',
  'walk_in',
  'other',
] as const;
export type QuotationChannel = (typeof QUOTATION_CHANNELS)[number];
export const OPEN_QUOTATION_STATUSES: readonly QuotationStatus[] = ['new', 'in_review', 'quoted'];

export const LEAD_STATUSES = ['new', 'contacted', 'qualified', 'proposal', 'won', 'lost', 'duplicate'] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];
export const LEAD_SOURCES = [
  'quote_form',
  'contact_form',
  'callback',
  'booking',
  'review',
  'phone',
  'email',
  'referral',
  'manual',
  'other',
] as const;
export type LeadSource = (typeof LEAD_SOURCES)[number];

export const APPOINTMENT_STATUSES = ['pending', 'confirmed', 'completed', 'cancelled', 'no_show'] as const;
export type AppointmentStatus = (typeof APPOINTMENT_STATUSES)[number];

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

export const STATISTIC_METRICS = [
  'approved_reviews_count',
  'average_rating',
  'completed_appointments',
  'accepted_quotations',
] as const;
