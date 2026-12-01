import type { PostStatus, Seo } from '@nxtgen/shared-types';
import { DomainError } from '../shared/domain-error';

export interface Post {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  body: string;
  coverUrl: string | null;
  coverAlt: string;
  category: string;
  tags: string[];
  authorName: string;
  status: PostStatus;
  publishedAt: Date | null;
  seo: Seo;
  updatedAt: Date;
  version: number;
}

/** Is the post visible on the website right now? (scheduled posts go live at publishedAt) */
export const isLive = (p: Pick<Post, 'status' | 'publishedAt'>, now: Date) =>
  (p.status === 'published' || p.status === 'scheduled') && !!p.publishedAt && p.publishedAt.getTime() <= now.getTime();

export const PostPolicy = {
  /** Publish now, or schedule when `at` is in the future. Thin posts are refused (SEO + quality). */
  publish(
    post: Pick<Post, 'body' | 'title' | 'excerpt'>,
    at: Date | undefined,
    now: Date,
  ): { status: PostStatus; publishedAt: Date } {
    const words = post.body
      .replace(/<[^>]*>/g, ' ')
      .split(/\s+/)
      .filter(Boolean).length;
    if (words < 50) {
      throw new DomainError(
        'VALIDATION_FAILED',
        `This article has ${words} words. Write at least 50 before publishing.`,
        { fields: { body: ['Too short to publish'] } },
      );
    }
    if (!post.excerpt.trim()) {
      throw new DomainError(
        'VALIDATION_FAILED',
        'Add a short excerpt before publishing (it is shown on the blog page and in search results).',
        { fields: { excerpt: ['Required to publish'] } },
      );
    }
    const when = at ?? now;
    return { status: when.getTime() > now.getTime() ? 'scheduled' : 'published', publishedAt: when };
  },
};
