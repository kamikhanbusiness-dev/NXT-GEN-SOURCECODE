import type { PageDocument } from '@nxtgen/shared-types';
import type { Versioned } from '../shared/repository';
import type { Page, PageKind, PageRevision } from './page';

export interface PublishedPage {
  slug: string;
  doc: PageDocument;
  publishedAt: Date | null;
  updatedAt: Date;
}

export interface PageRepository {
  list(): Promise<Page[]>;
  findById(id: string): Promise<Page | null>;
  /** Live content only (safe for the anon role: never reads the draft column). */
  findPublished(slug: string): Promise<PublishedPage | null>;
  /** Draft for signed previews (API role). */
  findDraft(slug: string): Promise<PublishedPage | null>;
  slugTaken(slug: string, exceptId?: string): Promise<boolean>;
  create(input: { slug: string; kind: PageKind; draft: PageDocument }): Promise<Page>;
  update(
    id: string,
    expectedVersion: number,
    patch: {
      draft?: PageDocument;
      published?: PageDocument | null;
      publishedAt?: Date | null;
      publishedBy?: string | null;
      slug?: string;
      deletedAt?: Date;
    },
  ): Promise<Versioned<Page>>;
  addRevision(pageId: string, doc: PageDocument, note: string): Promise<number>;
  listRevisions(pageId: string): Promise<PageRevision[]>;
  findRevision(pageId: string, revisionNo: number): Promise<PageRevision | null>;
  listPublishedForSitemap(): Promise<{ slug: string; updatedAt: Date; noindex: boolean }[]>;
}
