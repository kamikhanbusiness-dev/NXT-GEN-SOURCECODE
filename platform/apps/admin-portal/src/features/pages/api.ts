import type { PageDocument } from '@nxtgen/shared-types';
import { raw } from '@/components/resource/ResourcePage';

export type PageStatus = 'draft' | 'published' | 'changed';

export interface PageSummary {
  id: string;
  slug: string;
  path: string;
  kind: 'system' | 'custom';
  title: string;
  status: PageStatus;
  blockCount: number;
  publishedAt: string | null;
  updatedAt: string;
  version: number;
}

export interface PageDetail extends PageSummary {
  draft: PageDocument;
  published: PageDocument | null;
}

export interface PageRevision {
  revisionNo: number;
  note: string;
  createdAt: string;
  authorName: string | null;
}

export const pagesApi = {
  list: () => raw('GET', '/admin/v1/pages') as Promise<PageSummary[]>,
  get: (id: string) => raw('GET', `/admin/v1/pages/${id}`) as Promise<PageDetail>,
  create: (title: string, slug: string) => raw('POST', '/admin/v1/pages', { title, slug }) as Promise<PageSummary>,
  saveDraft: (id: string, version: number, doc: PageDocument) =>
    raw('PUT', `/admin/v1/pages/${id}/draft`, { version, doc }) as Promise<PageDetail>,
  publish: (id: string, version: number, note?: string) =>
    raw('POST', `/admin/v1/pages/${id}/publish`, { version, note: note || undefined }) as Promise<PageSummary>,
  unpublish: (id: string, version: number) =>
    raw('POST', `/admin/v1/pages/${id}/unpublish`, { version }) as Promise<PageSummary>,
  discard: (id: string, version: number) =>
    raw('POST', `/admin/v1/pages/${id}/discard`, { version }) as Promise<PageDetail>,
  revisions: (id: string) => raw('GET', `/admin/v1/pages/${id}/revisions`) as Promise<PageRevision[]>,
  restore: (id: string, revisionNo: number, version: number) =>
    raw('POST', `/admin/v1/pages/${id}/revisions/${revisionNo}/restore`, { version }) as Promise<PageDetail>,
  rename: (id: string, version: number, slug: string) =>
    raw('PATCH', `/admin/v1/pages/${id}/slug`, { version, slug }) as Promise<PageSummary>,
  remove: (id: string, version: number) => raw('DELETE', `/admin/v1/pages/${id}`, { version }),
  previewLink: (id: string) =>
    raw('POST', `/admin/v1/pages/${id}/preview-link`) as Promise<{ url: string; expiresAt: string }>,
};

export const siteUrl = (path: string) => `${(import.meta.env.VITE_LANDING_URL ?? '').replace(/\/$/, '')}${path}`;
