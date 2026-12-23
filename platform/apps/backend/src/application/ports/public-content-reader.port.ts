export interface PublicServiceSummaryRow {
  slug: string;
  name: string;
  summary: string;
  description: string;
  scene: string;
  icon: string | null;
  media: unknown;
  benefits: string[];
  isFeatured: boolean;
  category: { slug: string; name: string | null } | null;
  fromPriceMinor: number | null;
  currency: string;
}

export interface PublicAreaRow {
  id: string;
  parentId: string | null;
  kind: string;
  name: string;
  slug: string;
  postcodePrefixes: string[];
  intro: string;
  driveTime: string;
  highlights: string[];
  /** SEO → noindex: the page works but is not listed in menus, the footer or the sitemap */
  noindex: boolean;
}

export interface PublicProjectRow {
  slug: string;
  title: string;
  summary: string;
  description: string;
  category: string;
  location: string;
  systemDetails: string;
  completedOn: string | null;
  isFeatured: boolean;
  service: { slug: string; name: string } | null;
  /** Area pages this project appears on, in the order the owner chose (hidden areas dropped) */
  areas: { slug: string; name: string }[];
  images: { url: string; alt: string; width: number | null; height: number | null; focalX: number; focalY: number }[];
  updatedAt: string;
}

/** Read models for the public site (run as the `anon` DB role: RLS filters drafts/hidden rows). */
export interface PublicContentReader {
  services(): Promise<PublicServiceSummaryRow[]>;
  service(slug: string): Promise<Record<string, unknown> | null>;
  areas(): Promise<PublicAreaRow[]>;
  area(slug: string): Promise<Record<string, unknown> | null>;
  testimonials(featuredOnly: boolean): Promise<Record<string, unknown>[]>;
  /** Published projects (Our work), display order; images normalised. */
  projects(featuredOnly: boolean): Promise<PublicProjectRow[]>;
  reviews(
    page: number,
    pageSize: number,
    serviceId?: string,
  ): Promise<{ items: Record<string, unknown>[]; total: number }>;
  reviewSummary(): Promise<Record<string, unknown>>;
  faqs(q?: string, category?: string): Promise<{ categories: Record<string, unknown>[] }>;
  statistics(): Promise<
    {
      key: string;
      label: string;
      value: number | null;
      prefix: string;
      suffix: string;
      decimals: number;
      source: string;
      metric: string | null;
    }[]
  >;
  metric(kind: 'approved_reviews_count' | 'average_rating' | 'completed_visits'): Promise<number | null>;
  /** Active redirect rules (old URL → new URL). */
  redirects(): Promise<{ from: string; to: string; status: number }[]>;
  /** Services and town pages for sitemap.xml: real last-edit time and the SEO noindex flag. */
  sitemapRows(): Promise<{ services: SitemapRow[]; areas: (SitemapRow & { kind: string })[] }>;
}

export interface SitemapRow {
  slug: string;
  updatedAt: string;
  noindex: boolean;
}
