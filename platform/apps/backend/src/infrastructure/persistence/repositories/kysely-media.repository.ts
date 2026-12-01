import { Injectable } from '@nestjs/common';
import { sql, type Selectable } from 'kysely';
import type { MediaItem, MediaRepository } from '../../../domain/media/media.repository';
import type { ListResult, Paging } from '../../../domain/shared/repository';
import { Database } from '../database/database';
import type { DB } from '../database/db.types';
import { likePattern } from './repository.helpers';

const toItem = (r: Selectable<DB['media']>): MediaItem => ({
  id: r.id,
  path: r.path,
  url: r.url,
  fileName: r.file_name,
  mime: r.mime,
  sizeBytes: r.size_bytes,
  width: r.width,
  height: r.height,
  alt: r.alt,
  createdAt: r.created_at,
  version: r.version,
});

@Injectable()
export class KyselyMediaRepository implements MediaRepository {
  constructor(private readonly database: Database) {}

  async list(filter: { q?: string }, paging: Paging): Promise<ListResult<MediaItem>> {
    let q = this.database.db.selectFrom('media').where('deleted_at', 'is', null);
    if (filter.q)
      q = q.where((eb) =>
        eb.or([eb('file_name', 'ilike', likePattern(filter.q!)), eb('alt', 'ilike', likePattern(filter.q!))]),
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
    return { items: rows.map(toItem), total: Number(count.n) };
  }

  async findById(id: string): Promise<MediaItem | null> {
    const r = await this.database.db
      .selectFrom('media')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return r ? toItem(r) : null;
  }

  async create(item: Omit<MediaItem, 'id' | 'createdAt' | 'version'>): Promise<MediaItem> {
    const r = await this.database.db
      .insertInto('media')
      .values({
        path: item.path,
        url: item.url,
        file_name: item.fileName,
        mime: item.mime,
        size_bytes: item.sizeBytes,
        width: item.width,
        height: item.height,
        alt: item.alt,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toItem(r);
  }

  async updateAlt(id: string, expectedVersion: number, alt: string): Promise<MediaItem | 'conflict' | null> {
    const r = await this.database.db
      .updateTable('media')
      .set({ alt })
      .where('id', '=', id)
      .where('version', '=', expectedVersion)
      .where('deleted_at', 'is', null)
      .returningAll()
      .executeTakeFirst();
    if (r) return toItem(r);
    return (await this.findById(id)) ? 'conflict' : null;
  }

  async remove(id: string): Promise<boolean> {
    const r = await this.database.db
      .updateTable('media')
      .set({ deleted_at: new Date() })
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return Number(r.numUpdatedRows) > 0;
  }
}
