import type { ListResult, Paging, Versioned } from '../../domain/shared/repository';
import type { ResourceDef } from '../content/content.resources';

export type Row = Record<string, unknown> & { id: string; version: number };

/** Generic table gateway for registry resources. Keys are camelCase on both sides. */
export interface ContentStore {
  list(
    def: ResourceDef,
    opts: { filters: Record<string, unknown>; q?: string; includeDeleted?: boolean },
    paging: Paging,
  ): Promise<ListResult<Row>>;
  get(def: ResourceDef, id: string, opts?: { includeDeleted?: boolean }): Promise<Row | null>;
  create(def: ResourceDef, data: Record<string, unknown>): Promise<Row>;
  update(def: ResourceDef, id: string, expectedVersion: number, data: Record<string, unknown>): Promise<Versioned<Row>>;
  reorder(def: ResourceDef, items: { id: string; sortOrder: number }[]): Promise<void>;
  slugTaken(def: ResourceDef, slug: string, exceptId?: string): Promise<boolean>;
}
