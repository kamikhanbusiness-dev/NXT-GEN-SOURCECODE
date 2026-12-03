/* eslint-disable @typescript-eslint/no-explicit-any -- generic gateway over registry tables chosen at runtime (RESOURCES); inputs are validated DTOs. */
import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import type { ContentStore, Row } from '../../../application/ports/content-store.port';
import type { ResourceDef } from '../../../application/content/content.resources';
import type { ListResult, Paging, Versioned } from '../../../domain/shared/repository';
import { Database } from '../database/database';
import { json, likePattern, versionedUpdate } from './repository.helpers';
import { toSnake, rowToCamel } from './row-mapping';

function toColumns(def: ResourceDef, data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v === undefined) continue;
    const col = toSnake(k);
    out[col] = (def.jsonColumns as readonly string[]).includes(col) && v !== null ? json(v) : v;
  }
  return out;
}

@Injectable()
export class KyselyContentStore implements ContentStore {
  constructor(private readonly database: Database) {}

  private base(def: ResourceDef) {
    return (this.database.db as any).selectFrom(def.table);
  }

  async list(
    def: ResourceDef,
    opts: { filters: Record<string, unknown>; q?: string; includeDeleted?: boolean },
    paging: Paging,
  ): Promise<ListResult<Row>> {
    let q = this.base(def);
    if (def.softDelete && !opts.includeDeleted) q = q.where('deleted_at', 'is', null);
    for (const [param, value] of Object.entries(opts.filters)) {
      const col = (def.filters as Record<string, string>)[param];
      if (col) q = q.where(col, '=', value);
    }
    if (opts.q) {
      const p = likePattern(opts.q);
      q = q.where((eb: any) => {
        const ors = def.searchable.map((c) => eb(c, 'ilike', p));
        if (def.fullText)
          ors.push(eb(sql`${sql.ref(def.fullText)} @@ websearch_to_tsquery('english', ${opts.q})`, '=', true));
        return eb.or(ors);
      });
    }
    const [rows, count] = await Promise.all([
      q
        .selectAll()
        .orderBy(paging.sort, paging.dir)
        .orderBy('id')
        .limit(paging.pageSize)
        .offset((paging.page - 1) * paging.pageSize)
        .execute(),
      q.select((eb: any) => eb.fn.countAll().as('n')).executeTakeFirstOrThrow(),
    ]);
    return { items: rows.map(rowToCamel), total: Number(count.n) };
  }

  async get(def: ResourceDef, id: string, opts: { includeDeleted?: boolean } = {}): Promise<Row | null> {
    let q = this.base(def).selectAll().where('id', '=', id);
    if (def.softDelete && !opts.includeDeleted) q = q.where('deleted_at', 'is', null);
    const row = await q.executeTakeFirst();
    return row ? rowToCamel(row) : null;
  }

  async create(def: ResourceDef, data: Record<string, unknown>): Promise<Row> {
    const row = await (this.database.db as any)
      .insertInto(def.table)
      .values(toColumns(def, data))
      .returningAll()
      .executeTakeFirstOrThrow();
    return rowToCamel(row);
  }

  update(
    def: ResourceDef,
    id: string,
    expectedVersion: number,
    data: Record<string, unknown>,
  ): Promise<Versioned<Row>> {
    return versionedUpdate(this.database.db, def.table, id, expectedVersion, toColumns(def, data), rowToCamel);
  }

  async reorder(def: ResourceDef, items: { id: string; sortOrder: number }[]): Promise<void> {
    for (const i of items)
      await (this.database.db as any)
        .updateTable(def.table)
        .set({ sort_order: i.sortOrder })
        .where('id', '=', i.id)
        .execute();
  }

  async slugTaken(def: ResourceDef, slug: string, exceptId?: string): Promise<boolean> {
    if (!['faq_categories', 'service_categories', 'service_areas', 'landing_pages', 'projects'].includes(def.table))
      return false;
    let q = this.base(def).select('id').where('slug', '=', slug).where('deleted_at', 'is', null);
    if (exceptId) q = q.where('id', '<>', exceptId);
    return !!(await q.executeTakeFirst());
  }
}
