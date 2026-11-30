import type { ListResult, Paging, Versioned } from '../shared/repository';
import type { Post } from './post';

export type PostWrite = Partial<Omit<Post, 'id' | 'updatedAt' | 'version'>>;

export interface PostRepository {
  list(filter: { q?: string; status?: string; category?: string }, paging: Paging): Promise<ListResult<Post>>;
  findById(id: string): Promise<Post | null>;
  /** Live posts only (anon-safe columns; RLS also enforces published_at <= now()). */
  listLive(filter: { category?: string; limit: number; offset: number }): Promise<ListResult<Post>>;
  findLive(slug: string): Promise<Post | null>;
  /** Any status, for signed previews (API role). */
  findAny(slug: string): Promise<Post | null>;
  slugTaken(slug: string, exceptId?: string): Promise<boolean>;
  create(data: PostWrite & Pick<Post, 'slug' | 'title'>): Promise<Post>;
  update(id: string, expectedVersion: number, patch: PostWrite & { deletedAt?: Date }): Promise<Versioned<Post>>;
  listLiveForSitemap(): Promise<{ slug: string; updatedAt: Date; noindex: boolean }[]>;
}
