import { Inject, Injectable } from '@nestjs/common';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type ServiceRepository } from '../../domain/services/service.repository';
import { assertServiceTransition, ServiceDeactivationPolicy, type Service } from '../../domain/services/service';
import { safeSort, toPage } from '../../shared/pagination/pagination';
import { AppError } from '../../shared/errors/app-error';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { actorHas } from '../shared/current-actor';
import { slugify } from '../shared/slugify';
import { unwrap } from '../shared/optimistic-lock';
import type {
  ChangeServiceStatusDto,
  CreateServiceDto,
  DeleteServiceDto,
  ListServicesQueryDto,
  ReorderDto,
  UpdateServiceDto,
} from './services.dto';

const SORTABLE = ['sort_order', 'name', 'created_at', 'updated_at', 'status'] as const;

@Injectable()
export class ServiceUseCases {
  constructor(
    @Inject(REPOSITORIES.services) private readonly services: ServiceRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
  ) {}

  async list(q: ListServicesQueryDto) {
    const { items, total } = await this.services.list(
      {
        q: q.q,
        status: q.status,
        categoryId: q.categoryId,
        featured: q.featured,
        includeDeleted: q.includeDeleted && actorHas('admin'),
      },
      { page: q.page, pageSize: q.pageSize, sort: safeSort(q.sort, SORTABLE, 'sort_order'), dir: q.dir },
    );
    return toPage(items, total, q.page, q.pageSize);
  }

  async get(id: string): Promise<Service> {
    const s = await this.services.findById(id, { includeDeleted: actorHas('admin') });
    if (!s) throw AppError.notFound('Service', id);
    return s;
  }

  async create(dto: CreateServiceDto): Promise<Service> {
    const slug = dto.slug ?? slugify(dto.name);
    if (!slug)
      throw new AppError('VALIDATION_FAILED', 'Could not derive a slug from the name', {
        fields: { slug: ['Required'] },
      });
    if (await this.services.slugExists(slug)) {
      throw new AppError('DUPLICATE', `A service with slug "${slug}" already exists`, {
        fields: { slug: ['Already in use'] },
      });
    }
    return this.services.create({ ...dto, slug, status: dto.status ?? 'draft' });
  }

  async update(id: string, dto: UpdateServiceDto): Promise<Service> {
    const { version, ...patch } = dto;
    if (patch.slug && (await this.services.slugExists(patch.slug, id))) {
      throw new AppError('DUPLICATE', `Slug "${patch.slug}" is already in use`, {
        fields: { slug: ['Already in use'] },
      });
    }
    return unwrap(await this.services.update(id, version, patch), 'Service', id);
  }

  /** BUSINESS-RULES #1 */
  async changeStatus(id: string, dto: ChangeServiceStatusDto): Promise<Service> {
    const current = await this.get(id);
    assertServiceTransition(current.status, dto.status);
    if (current.status === 'active' && dto.status !== 'active') {
      const usage = await this.services.usage(id, this.clock.now());
      ServiceDeactivationPolicy.check(usage, { force: !!dto.force, actorCanForce: actorHas('admin') });
    }
    return unwrap(await this.services.update(id, dto.version, { status: dto.status }), 'Service', id);
  }

  /** BUSINESS-RULES #2: soft delete, same in-use rule as deactivation. */
  async remove(id: string, dto: DeleteServiceDto): Promise<Service> {
    await this.get(id);
    const usage = await this.services.usage(id, this.clock.now());
    ServiceDeactivationPolicy.check(usage, { force: !!dto.force, actorCanForce: actorHas('admin') });
    return unwrap(
      await this.services.update(id, dto.version, { deletedAt: this.clock.now(), status: 'inactive' }),
      'Service',
      id,
    );
  }

  async restore(id: string, version: number): Promise<Service> {
    const s = await this.services.findById(id, { includeDeleted: true });
    if (!s || !s.deletedAt) throw AppError.notFound('Deleted service', id);
    if (await this.services.slugExists(s.slug, id)) {
      throw new AppError('DUPLICATE', `Another service now uses slug "${s.slug}". Rename it first.`);
    }
    return unwrap(await this.services.update(id, version, { deletedAt: null, status: 'draft' }), 'Service', id);
  }

  async reorder(dto: ReorderDto): Promise<void> {
    await this.services.reorder(dto.items);
  }
}
