export type Versioned<T> = { kind: 'ok'; value: T } | { kind: 'conflict'; current: T } | { kind: 'not_found' };

export interface ListResult<T> {
  items: T[];
  total: number;
}

export interface Paging {
  page: number;
  pageSize: number;
  sort: string;
  dir: 'asc' | 'desc';
}

export const REPOSITORIES = {
  services: Symbol('ServiceRepository'),
  pricing: Symbol('PricingRepository'),
  quotations: Symbol('QuotationRepository'),
  activity: Symbol('ActivityRepository'),
  forms: Symbol('FormRepository'),
  leads: Symbol('LeadRepository'),
  bookings: Symbol('BookingRepository'),
  pages: Symbol('PageRepository'),
  posts: Symbol('PostRepository'),
  site: Symbol('SiteRepository'),
  media: Symbol('MediaRepository'),
} as const;
