/**
 * Repository interfaces (ports owned by the domain). Implemented in infrastructure/repositories.
 * Every write that takes `expectedVersion` uses optimistic locking and returns a `Versioned` outcome.
 */
import type { ServiceStatus } from '@nxtgen/shared-types';
import type { Service, ServiceUsage } from './service';
import { Versioned, ListResult, Paging } from '../shared/repository';

// ---------------------------------------------------------------------------
export interface ServiceFilter {
  q?: string;
  status?: ServiceStatus;
  categoryId?: string;
  featured?: boolean;
  includeDeleted?: boolean;
}

export type ServiceWrite = Partial<Omit<Service, 'id' | 'createdAt' | 'updatedAt' | 'deletedAt' | 'version'>>;

export interface ServiceRepository {
  list(filter: ServiceFilter, paging: Paging): Promise<ListResult<Service>>;
  findById(id: string, opts?: { includeDeleted?: boolean }): Promise<Service | null>;
  slugExists(slug: string, exceptId?: string): Promise<boolean>;
  create(data: ServiceWrite & Pick<Service, 'slug' | 'name'>): Promise<Service>;
  update(
    id: string,
    expectedVersion: number,
    patch: ServiceWrite & { deletedAt?: Date | null },
  ): Promise<Versioned<Service>>;
  usage(id: string, now: Date): Promise<ServiceUsage>;
  reorder(order: { id: string; sortOrder: number }[]): Promise<void>;
}
