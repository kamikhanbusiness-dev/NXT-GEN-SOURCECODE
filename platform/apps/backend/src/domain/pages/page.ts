import type { PageDocument } from '@nxtgen/shared-types';
import { DomainError } from '../shared/domain-error';

export type PageKind = 'system' | 'custom';
export type PageStatus = 'draft' | 'published' | 'changed';

export interface Page {
  id: string;
  slug: string;
  kind: PageKind;
  draft: PageDocument;
  published: PageDocument | null;
  publishedAt: Date | null;
  updatedAt: Date;
  version: number;
}

export interface PageRevision {
  revisionNo: number;
  note: string;
  createdAt: Date;
  createdBy: string | null;
  authorName: string | null;
  doc?: PageDocument;
}

/** "Published", "Draft" (never published) or "Changed" (published, with unpublished edits). */
export function pageStatus(p: Pick<Page, 'draft' | 'published'>): PageStatus {
  if (!p.published) return 'draft';
  return JSON.stringify(p.published) === JSON.stringify(p.draft) ? 'published' : 'changed';
}

/** Website URL of a page: home is "/", every other page lives at "/<slug>". */
export const pagePath = (slug: string) => (slug === 'home' ? '/' : `/${slug}`);

/** Website routes a custom page can't take (kept in sync with the pages_reserved_slugs DB check). */
export const RESERVED_SLUGS = [
  'admin',
  'api',
  'blog',
  'services',
  'areas',
  'contact',
  'about',
  'get-a-quote',
  'home',
  'sitemap',
  'robots',
  'privacy-policy',
  'our-work',
] as const;

export const PagePolicy = {
  assertSlugAvailable(slug: string): void {
    if ((RESERVED_SLUGS as readonly string[]).includes(slug)) {
      throw new DomainError('VALIDATION_FAILED', `/${slug} is used by the website itself. Choose another address.`, {
        fields: { slug: ['Reserved address'] },
      });
    }
  },
  /** System pages back fixed website routes (home, services …): they can't be deleted, renamed or unpublished. */
  assertCustom(page: Pick<Page, 'kind' | 'slug'>, action: string): void {
    if (page.kind === 'system') {
      throw new DomainError(
        'FORBIDDEN',
        `“${page.slug}” is a built-in page and can't be ${action}. You can still edit and republish its content.`,
      );
    }
  },
  assertPublishable(page: Pick<Page, 'draft' | 'published'>): void {
    if (page.published && pageStatus(page) === 'published') {
      throw new DomainError('VALIDATION_FAILED', 'There are no changes to publish');
    }
  },
};
