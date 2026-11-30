import { Injectable } from '@nestjs/common';
import { sql, type Insertable, type Selectable } from 'kysely';
import type { DB } from '../database/db.types';
import { OPEN_QUOTATION_STATUSES } from '@nxtgen/shared-types';
import type { ListResult, Paging, Versioned } from '../../../domain/shared/repository';
import type { ServiceFilter, ServiceRepository, ServiceWrite } from '../../../domain/services/service.repository';
import type { Service, ServiceUsage } from '../../../domain/services/service';
import { Database } from '../database/database';
import { defined, json, likePattern, versionedUpdate } from './repository.helpers';

const toService = (r: Selectable<DB['services']>): Service => ({
  id: r.id,
  categoryId: r.category_id,
  slug: r.slug,
  name: r.name,
  summary: r.summary,
  description: r.description,
  icon: r.icon,
  scene: r.scene,
  media: (r.media ?? []) as Service['media'],
  benefits: r.benefits ?? [],
  seo: (r.seo ?? {}) as Record<string, unknown>,
  isFeatured: r.is_featured,
  status: r.status,
  sortOrder: r.sort_order,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
  deletedAt: r.deleted_at,
  version: r.version,
});

const serviceColumns = (d: ServiceWrite & { deletedAt?: Date | null }) =>
  defined({
    category_id: d.categoryId,
    slug: d.slug,
    name: d.name,
    summary: d.summary,
    description: d.description,
    icon: d.icon,
    scene: d.scene,
    media: d.media === undefined ? undefined : json(d.media),
    benefits: d.benefits,
    seo: d.seo === undefined ? undefined : json(d.seo),
    is_featured: d.isFeatured,
    status: d.status,
    sort_order: d.sortOrder,
    deleted_at: d.deletedAt,
  });

@Injectable()
export class KyselyServiceRepository implements ServiceRepository {
  constructor(private readonly database: Database) {}

  async list(filter: ServiceFilter, paging: Paging): Promise<ListResult<Service>> {
    let q = this.database.db.selectFrom('services');
    if (!filter.includeDeleted) q = q.where('deleted_at', 'is', null);
    if (filter.status) q = q.where('status', '=', filter.status);
    if (filter.categoryId) q = q.where('category_id', '=', filter.categoryId);
    if (filter.featured !== undefined) q = q.where('is_featured', '=', filter.featured);
    if (filter.q)
      q = q.where((eb) =>
        eb.or([eb('name', 'ilike', likePattern(filter.q!)), eb('slug', 'ilike', likePattern(filter.q!))]),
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
    return { items: rows.map(toService), total: Number(count.n) };
  }

  async findById(id: string, opts: { includeDeleted?: boolean } = {}): Promise<Service | null> {
    let q = this.database.db.selectFrom('services').selectAll().where('id', '=', id);
    if (!opts.includeDeleted) q = q.where('deleted_at', 'is', null);
    const row = await q.executeTakeFirst();
    return row ? toService(row) : null;
  }

  async slugExists(slug: string, exceptId?: string): Promise<boolean> {
    let q = this.database.db
      .selectFrom('services')
      .select('id')
      .where('slug', '=', slug)
      .where('deleted_at', 'is', null);
    if (exceptId) q = q.where('id', '<>', exceptId);
    return !!(await q.executeTakeFirst());
  }

  async create(data: ServiceWrite & Pick<Service, 'slug' | 'name'>): Promise<Service> {
    const row = await this.database.db
      .insertInto('services')
      .values(serviceColumns(data) as Insertable<DB['services']>)
      .returningAll()
      .executeTakeFirstOrThrow();
    return toService(row);
  }

  update(
    id: string,
    expectedVersion: number,
    patch: ServiceWrite & { deletedAt?: Date | null },
  ): Promise<Versioned<Service>> {
    return versionedUpdate(this.database.db, 'services', id, expectedVersion, serviceColumns(patch), toService);
  }

  async usage(id: string, now: Date): Promise<ServiceUsage> {
    const db = this.database.db;
    const [q, a] = await Promise.all([
      db
        .selectFrom('quotations')
        .select((eb) => eb.fn.countAll<number>().as('n'))
        .where('service_id', '=', id)
        .where('status', 'in', [...OPEN_QUOTATION_STATUSES])
        .where('deleted_at', 'is', null)
        .executeTakeFirstOrThrow(),
      db
        .selectFrom('appointments')
        .select((eb) => eb.fn.countAll<number>().as('n'))
        .where('service_id', '=', id)
        .where('status', 'in', ['pending', 'confirmed'])
        .where('starts_at', '>', now)
        .where('deleted_at', 'is', null)
        .executeTakeFirstOrThrow(),
    ]);
    return { openQuotations: Number(q.n), upcomingAppointments: Number(a.n) };
  }

  async reorder(order: { id: string; sortOrder: number }[]): Promise<void> {
    for (const o of order) {
      await this.database.db.updateTable('services').set({ sort_order: o.sortOrder }).where('id', '=', o.id).execute();
    }
  }
}
