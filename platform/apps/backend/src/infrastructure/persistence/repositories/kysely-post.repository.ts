import { Injectable } from '@nestjs/common';
import { sql, type Insertable, type Selectable } from 'kysely';
import type { PostStatus, Seo } from '@nxtgen/shared-types';
import type { Post } from '../../../domain/posts/post';
import type { PostRepository, PostWrite } from '../../../domain/posts/post.repository';
import type { ListResult, Paging, Versioned } from '../../../domain/shared/repository';
import { Database } from '../database/database';
import type { DB } from '../database/db.types';
import { defined, json, likePattern, versionedUpdate } from './repository.helpers';

/** Columns the anon role may read (see migration 0007). */
const PUBLIC_COLUMNS = [
  'id',
  'slug',
  'title',
  'excerpt',
  'body',
  'cover_url',
  'cover_alt',
  'category',
  'tags',
  'author_name',
  'status',
  'published_at',
  'seo',
  'updated_at',
] as const;

type PostRow = Pick<Selectable<DB['posts']>, (typeof PUBLIC_COLUMNS)[number]> & { version?: number };

const toPost = (r: PostRow): Post => ({
  id: r.id,
  slug: r.slug,
  title: r.title,
  excerpt: r.excerpt,
  body: r.body,
  coverUrl: r.cover_url,
  coverAlt: r.cover_alt,
  category: r.category,
  tags: r.tags,
  authorName: r.author_name,
  status: r.status as PostStatus,
  publishedAt: r.published_at,
  seo: (r.seo ?? { noindex: false }) as Seo,
  updatedAt: r.updated_at,
  version: r.version ?? 0,
});

const columns = (d: PostWrite & { deletedAt?: Date }) =>
  defined({
    slug: d.slug,
    title: d.title,
    excerpt: d.excerpt,
    body: d.body,
    cover_url: d.coverUrl,
    cover_alt: d.coverAlt,
    category: d.category,
    tags: d.tags,
    author_name: d.authorName,
    status: d.status,
    published_at: d.publishedAt,
    seo: d.seo === undefined ? undefined : json(d.seo),
    deleted_at: d.deletedAt,
  });

@Injectable()
export class KyselyPostRepository implements PostRepository {
  constructor(private readonly database: Database) {}

  async list(filter: { q?: string; status?: string; category?: string }, paging: Paging): Promise<ListResult<Post>> {
    let q = this.database.db.selectFrom('posts').where('deleted_at', 'is', null);
    if (filter.status) q = q.where('status', '=', filter.status);
    if (filter.category) q = q.where('category', '=', filter.category);
    if (filter.q)
      q = q.where((eb) =>
        eb.or([eb('title', 'ilike', likePattern(filter.q!)), eb('excerpt', 'ilike', likePattern(filter.q!))]),
      );
    const [rows, count] = await Promise.all([
      q
        .selectAll()
        .orderBy(sql.ref(paging.sort), paging.dir)
        .orderBy('id')
        .limit(paging.pageSize)
        .offset((paging.page - 1) * paging.pageSize)
        .execute(),
      q.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
    ]);
    return { items: rows.map(toPost), total: Number(count.n) };
  }

  async findById(id: string): Promise<Post | null> {
    const row = await this.database.db
      .selectFrom('posts')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row ? toPost(row) : null;
  }

  private live() {
    return this.database.db
      .selectFrom('posts')
      .select([...PUBLIC_COLUMNS])
      .where('deleted_at', 'is', null)
      .where('status', 'in', ['published', 'scheduled'])
      .where('published_at', '<=', new Date());
  }

  async listLive(filter: { category?: string; limit: number; offset: number }): Promise<ListResult<Post>> {
    let q = this.live();
    if (filter.category) q = q.where('category', '=', filter.category);
    const rows = await q
      .orderBy('published_at', 'desc')
      .limit(filter.limit + 1)
      .offset(filter.offset)
      .execute();
    const total = await (filter.category ? this.live().where('category', '=', filter.category) : this.live())
      .clearSelect()
      .select((eb) => eb.fn.countAll<number>().as('n'))
      .executeTakeFirstOrThrow();
    return { items: rows.slice(0, filter.limit).map(toPost), total: Number(total.n) };
  }

  async findLive(slug: string): Promise<Post | null> {
    const row = await this.live().where('slug', '=', slug).executeTakeFirst();
    return row ? toPost(row) : null;
  }

  async findAny(slug: string): Promise<Post | null> {
    const row = await this.database.db
      .selectFrom('posts')
      .selectAll()
      .where('slug', '=', slug)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row ? toPost(row) : null;
  }

  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    let q = this.database.db.selectFrom('posts').select('id').where('slug', '=', slug).where('deleted_at', 'is', null);
    if (exceptId) q = q.where('id', '<>', exceptId);
    return !!(await q.executeTakeFirst());
  }

  async create(data: PostWrite & Pick<Post, 'slug' | 'title'>): Promise<Post> {
    const row = await this.database.db
      .insertInto('posts')
      .values(columns(data) as Insertable<DB['posts']>)
      .returningAll()
      .executeTakeFirstOrThrow();
    return toPost(row);
  }

  update(id: string, expectedVersion: number, patch: PostWrite & { deletedAt?: Date }): Promise<Versioned<Post>> {
    return versionedUpdate(this.database.db, 'posts', id, expectedVersion, columns(patch), toPost);
  }

  async listLiveForSitemap() {
    const rows = await this.live().clearSelect().select(['slug', 'updated_at', 'seo']).execute();
    return rows.map((r) => ({
      slug: r.slug,
      updatedAt: r.updated_at,
      noindex: !!(r.seo as { noindex?: boolean } | null)?.noindex,
    }));
  }
}
