import { Injectable } from '@nestjs/common';
import { sql, type Selectable } from 'kysely';
import type { PageDocument } from '@nxtgen/shared-types';
import type { Page, PageKind, PageRevision } from '../../../domain/pages/page';
import type { PageRepository, PublishedPage } from '../../../domain/pages/page.repository';
import type { Versioned } from '../../../domain/shared/repository';
import { Database } from '../database/database';
import type { DB } from '../database/db.types';
import { defined, json, versionedUpdate } from './repository.helpers';

const toPage = (r: Selectable<DB['pages']>): Page => ({
  id: r.id,
  slug: r.slug,
  kind: r.kind as PageKind,
  draft: r.draft as unknown as PageDocument,
  published: (r.published as unknown as PageDocument | null) ?? null,
  publishedAt: r.published_at,
  updatedAt: r.updated_at,
  version: r.version,
});

@Injectable()
export class KyselyPageRepository implements PageRepository {
  constructor(private readonly database: Database) {}

  async list(): Promise<Page[]> {
    const rows = await this.database.db
      .selectFrom('pages')
      .selectAll()
      .where('deleted_at', 'is', null)
      // Built-in pages first, in site order; then custom pages A–Z.
      .orderBy(sql`case kind when 'system' then 0 else 1 end`)
      .orderBy(sql`array_position(array['home','services','areas','about','contact','blog','get-a-quote'], slug)`)
      .orderBy('slug')
      .execute();
    return rows.map(toPage);
  }

  async findById(id: string): Promise<Page | null> {
    const row = await this.database.db
      .selectFrom('pages')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row ? toPage(row) : null;
  }

  async findPublished(slug: string): Promise<PublishedPage | null> {
    // Column list matches the anon column grant (never `draft`).
    const row = await this.database.db
      .selectFrom('pages')
      .select(['slug', 'published', 'published_at', 'updated_at'])
      .where('slug', '=', slug)
      .where('deleted_at', 'is', null)
      .where('published', 'is not', null)
      .executeTakeFirst();
    return row
      ? {
          slug: row.slug,
          doc: row.published as unknown as PageDocument,
          publishedAt: row.published_at,
          updatedAt: row.updated_at,
        }
      : null;
  }

  async findDraft(slug: string): Promise<PublishedPage | null> {
    const row = await this.database.db
      .selectFrom('pages')
      .select(['slug', 'draft', 'published_at', 'updated_at'])
      .where('slug', '=', slug)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row
      ? {
          slug: row.slug,
          doc: row.draft as unknown as PageDocument,
          publishedAt: row.published_at,
          updatedAt: row.updated_at,
        }
      : null;
  }

  async slugTaken(slug: string, exceptId?: string): Promise<boolean> {
    let q = this.database.db.selectFrom('pages').select('id').where('slug', '=', slug).where('deleted_at', 'is', null);
    if (exceptId) q = q.where('id', '<>', exceptId);
    return !!(await q.executeTakeFirst());
  }

  async create(input: { slug: string; kind: PageKind; draft: PageDocument }): Promise<Page> {
    const row = await this.database.db
      .insertInto('pages')
      .values({ slug: input.slug, kind: input.kind, draft: json(input.draft) })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toPage(row);
  }

  update(
    id: string,
    expectedVersion: number,
    patch: Parameters<PageRepository['update']>[2],
  ): Promise<Versioned<Page>> {
    return versionedUpdate(
      this.database.db,
      'pages',
      id,
      expectedVersion,
      defined({
        draft: patch.draft === undefined ? undefined : json(patch.draft),
        published: patch.published === undefined ? undefined : patch.published === null ? null : json(patch.published),
        published_at: patch.publishedAt,
        published_by: patch.publishedBy,
        slug: patch.slug,
        deleted_at: patch.deletedAt,
      }),
      toPage,
    );
  }

  async addRevision(pageId: string, doc: PageDocument, note: string): Promise<number> {
    const row = await this.database.db
      .insertInto('page_revisions')
      .values((eb) => ({
        page_id: pageId,
        doc: json(doc),
        note,
        revision_no: eb
          .selectFrom('page_revisions')
          .select(sql<number>`coalesce(max(revision_no), 0) + 1`.as('n'))
          .where('page_id', '=', pageId),
      }))
      .returning('revision_no')
      .executeTakeFirstOrThrow();
    return row.revision_no;
  }

  async listRevisions(pageId: string): Promise<PageRevision[]> {
    const rows = await this.database.db
      .selectFrom('page_revisions as r')
      .leftJoin('admin_users as u', 'u.id', 'r.created_by')
      .select(['r.revision_no', 'r.note', 'r.created_at', 'r.created_by', 'u.full_name'])
      .where('r.page_id', '=', pageId)
      .orderBy('r.revision_no', 'desc')
      .limit(100)
      .execute();
    return rows.map((r) => ({
      revisionNo: r.revision_no,
      note: r.note,
      createdAt: r.created_at,
      createdBy: r.created_by,
      authorName: r.full_name,
    }));
  }

  async findRevision(pageId: string, revisionNo: number): Promise<PageRevision | null> {
    const r = await this.database.db
      .selectFrom('page_revisions')
      .selectAll()
      .where('page_id', '=', pageId)
      .where('revision_no', '=', revisionNo)
      .executeTakeFirst();
    return r
      ? {
          revisionNo: r.revision_no,
          note: r.note,
          createdAt: r.created_at,
          createdBy: r.created_by,
          authorName: null,
          doc: r.doc as unknown as PageDocument,
        }
      : null;
  }

  async listPublishedForSitemap() {
    const rows = await this.database.db
      .selectFrom('pages')
      .select([
        'slug',
        'updated_at',
        sql<boolean>`coalesce((published -> 'seo' ->> 'noindex')::boolean, false)`.as('noindex'),
      ])
      .where('deleted_at', 'is', null)
      .where('published', 'is not', null)
      .execute();
    return rows.map((r) => ({ slug: r.slug, updatedAt: r.updated_at, noindex: r.noindex }));
  }
}
