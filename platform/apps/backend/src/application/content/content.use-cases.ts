import { Inject, Injectable } from '@nestjs/common';
import { AppError } from '../../shared/errors/app-error';
import { safeSort, toPage } from '../../shared/pagination/pagination';
import { actorHas } from '../shared/current-actor';
import { unwrap } from '../shared/optimistic-lock';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { CONTENT_PORTS } from '../ports/content-port.tokens';
import { type ContentStore, type Row } from '../ports/content-store.port';
import type { ResourceDef } from './content.resources';
import type { ContentListQueryDto } from './content.dto';
import type { ReorderDto } from '../services/services.dto';

/** Generic CRUD for every registry resource (BUSINESS-RULES #2, #13, #17). */
@Injectable()
export class ContentUseCases {
  constructor(
    @Inject(CONTENT_PORTS.store) private readonly store: ContentStore,
    @Inject(PORTS.clock) private readonly clock: Clock,
  ) {}

  async list(def: ResourceDef, q: ContentListQueryDto) {
    const filters: Record<string, unknown> = {};
    for (const param of Object.keys(def.filters)) {
      const v = (q as unknown as Record<string, unknown>)[param];
      if (v !== undefined) filters[param] = v;
    }
    const sort = safeSort(q.sort, def.sortable, def.defaultSort);
    const { items, total } = await this.store.list(
      def,
      { filters, q: q.q, includeDeleted: q.includeDeleted && actorHas('admin') },
      {
        page: q.page,
        pageSize: q.pageSize,
        sort,
        dir: q.sort ? q.dir : (def.defaultDir ?? 'asc'),
      },
    );
    return toPage(items, total, q.page, q.pageSize);
  }

  async get(def: ResourceDef, id: string): Promise<Row> {
    const row = await this.store.get(def, id, { includeDeleted: actorHas('admin') });
    if (!row) throw AppError.notFound(def.label, id);
    return row;
  }

  async create(def: ResourceDef, data: Record<string, unknown>): Promise<Row> {
    this.assertWrite(def);
    await this.assertSlugFree(def, data.slug as string | undefined);
    return this.store.create(def, this.clean(def, data));
  }

  async update(def: ResourceDef, id: string, data: Record<string, unknown> & { version: number }): Promise<Row> {
    this.assertWrite(def);
    const { version, ...patch } = data;
    await this.assertSlugFree(def, patch.slug as string | undefined, id);
    return unwrap(await this.store.update(def, id, version, this.clean(def, patch)), def.label, id);
  }

  async remove(def: ResourceDef, id: string, version: number): Promise<void> {
    this.assertWrite(def);
    if (!def.softDelete) throw new AppError('FORBIDDEN', `${def.label} cannot be deleted`);
    unwrap(await this.store.update(def, id, version, { deletedAt: this.clock.now() }), def.label, id);
  }

  async restore(def: ResourceDef, id: string, version: number): Promise<Row> {
    const row = await this.store.get(def, id, { includeDeleted: true });
    if (!row?.deletedAt) throw AppError.notFound(`Deleted ${def.label.toLowerCase()}`, id);
    await this.assertSlugFree(def, row.slug as string | undefined, id);
    return unwrap(await this.store.update(def, id, version, { deletedAt: null }), def.label, id);
  }

  async reorder(def: ResourceDef, dto: ReorderDto): Promise<void> {
    this.assertWrite(def);
    await this.store.reorder(def, dto.items);
  }

  private assertWrite(def: ResourceDef) {
    if (!actorHas(def.writeRole))
      throw new AppError('FORBIDDEN', `Editing ${def.label.toLowerCase()}s requires the ${def.writeRole} role`);
  }

  private async assertSlugFree(def: ResourceDef, slug: string | undefined, exceptId?: string) {
    if (slug && (await this.store.slugTaken(def, slug, exceptId))) {
      throw new AppError('DUPLICATE', `Slug "${slug}" is already in use`, { fields: { slug: ['Already in use'] } });
    }
  }

  /** Drop read-only columns so clients can never set published/status/moderation fields directly. */
  private clean(def: ResourceDef, data: Record<string, unknown>) {
    const blocked = new Set<string>(
      (def.readOnly ?? []).map((c) => c.replace(/_([a-z])/g, (_, ch: string) => ch.toUpperCase())),
    );
    return Object.fromEntries(Object.entries(data).filter(([k, v]) => v !== undefined && !blocked.has(k)));
  }
}
