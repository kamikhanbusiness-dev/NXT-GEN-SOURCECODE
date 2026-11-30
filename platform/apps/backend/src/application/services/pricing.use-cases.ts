import { Inject, Injectable } from '@nestjs/common';
import { REPOSITORIES } from '../../domain/shared/repository';
import { type PricingRepository } from '../../domain/services/pricing.repository';
import { type ServiceRepository } from '../../domain/services/service.repository';
import { type Service } from '../../domain/services/service';
import { findConflictingDiscounts, type Discount, type PricingTier } from '../../domain/services/pricing';
import { AppError } from '../../shared/errors/app-error';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { unwrap } from '../shared/optimistic-lock';
import type {
  CreateDiscountDto,
  CreatePricingTierDto,
  SchedulePriceChangeDto,
  UpdateDiscountDto,
  UpdatePricingTierDto,
} from './services.dto';

// ---------------------------------------------------------------------------

@Injectable()
export class PricingUseCases {
  constructor(
    @Inject(REPOSITORIES.pricing) private readonly pricing: PricingRepository,
    @Inject(REPOSITORIES.services) private readonly services: ServiceRepository,
    @Inject(PORTS.clock) private readonly clock: Clock,
  ) {}

  private async requireService(serviceId: string): Promise<Service> {
    const s = await this.services.findById(serviceId);
    if (!s) throw AppError.notFound('Service', serviceId);
    return s;
  }

  async listTiers(serviceId: string, includeEnded = false): Promise<PricingTier[]> {
    await this.requireService(serviceId);
    return this.pricing.listTiers(serviceId, { includeEnded });
  }

  async createTier(serviceId: string, dto: CreatePricingTierDto): Promise<PricingTier> {
    await this.requireService(serviceId);
    this.assertRange(dto.amountMinor, dto.maxAmountMinor);
    // PRICING_PERIOD_OVERLAP comes from the EXCLUDE constraint (mapped by the exception filter).
    return this.pricing.createTier(serviceId, {
      ...dto,
      effectiveFrom: dto.effectiveFrom ? new Date(dto.effectiveFrom) : this.clock.now(),
      effectiveTo: dto.effectiveTo ? new Date(dto.effectiveTo) : null,
    });
  }

  async updateTier(tierId: string, dto: UpdatePricingTierDto): Promise<PricingTier> {
    const tier = await this.requireTier(tierId);
    const { version, effectiveFrom, effectiveTo, ...rest } = dto;
    this.assertRange(
      dto.amountMinor ?? tier.amountMinor,
      dto.maxAmountMinor === undefined ? tier.maxAmountMinor : dto.maxAmountMinor,
    );
    return unwrap(
      await this.pricing.updateTier(tierId, version, {
        ...rest,
        effectiveFrom: effectiveFrom ? new Date(effectiveFrom) : undefined,
        effectiveTo: effectiveTo === undefined ? undefined : effectiveTo === null ? null : new Date(effectiveTo),
      }),
      'Pricing tier',
      tierId,
    );
  }

  /**
   * End the current row at T and start a new row at T, in the same transaction, so price
   * history stays continuous and pending quotations keep their snapshots (BUSINESS-RULES #3/#6).
   */
  async schedulePriceChange(
    tierId: string,
    dto: SchedulePriceChangeDto,
  ): Promise<{ ended: PricingTier; next: PricingTier }> {
    const tier = await this.requireTier(tierId);
    const at = new Date(dto.effectiveFrom);
    if (at.getTime() <= tier.effectiveFrom.getTime()) {
      throw new AppError('VALIDATION_FAILED', 'The new price must start after the current one', {
        fields: { effectiveFrom: ['Too early'] },
      });
    }
    if (tier.effectiveTo && at.getTime() >= tier.effectiveTo.getTime()) {
      throw new AppError('VALIDATION_FAILED', 'The current price already ends before this date');
    }
    this.assertRange(dto.amountMinor, dto.maxAmountMinor === undefined ? tier.maxAmountMinor : dto.maxAmountMinor);
    const ended = unwrap(
      await this.pricing.updateTier(tierId, dto.version, { effectiveTo: at, isDefault: false }),
      'Pricing tier',
      tierId,
    );
    const next = await this.pricing.createTier(tier.serviceId, {
      tierCode: tier.tierCode,
      name: tier.name,
      description: tier.description,
      currency: tier.currency,
      unit: tier.unit,
      amountMinor: dto.amountMinor,
      maxAmountMinor: dto.maxAmountMinor === undefined ? tier.maxAmountMinor : dto.maxAmountMinor,
      minQuantity: tier.minQuantity,
      features: tier.features,
      isDefault: tier.isDefault,
      sortOrder: tier.sortOrder,
      effectiveFrom: at,
      effectiveTo: tier.effectiveTo,
    });
    return { ended, next };
  }

  async removeTier(tierId: string, version: number): Promise<void> {
    await this.requireTier(tierId);
    unwrap(
      await this.pricing.updateTier(tierId, version, {
        deletedAt: this.clock.now(),
        isActive: false,
        isDefault: false,
      }),
      'Pricing tier',
      tierId,
    );
  }

  history(tierId: string) {
    return this.pricing.history(tierId);
  }

  listDiscounts(serviceId?: string, includeExpired = false): Promise<Discount[]> {
    return this.pricing.listDiscounts({ serviceId, includeExpired, now: this.clock.now() });
  }

  /** BUSINESS-RULES #7: conflicts are returned as warnings, not errors. */
  async createDiscount(dto: CreateDiscountDto): Promise<Discount & { conflicts: Discount[] }> {
    this.assertDiscount(dto.kind, dto.value, dto.validFrom, dto.validTo);
    const created = await this.pricing.createDiscount({
      ...dto,
      validFrom: new Date(dto.validFrom),
      validTo: dto.validTo ? new Date(dto.validTo) : null,
      code: dto.code ?? null,
    });
    const others = await this.pricing.listDiscounts({
      serviceId: created.serviceId ?? undefined,
      now: this.clock.now(),
    });
    return { ...created, conflicts: findConflictingDiscounts(created, others) };
  }

  async updateDiscount(id: string, dto: UpdateDiscountDto): Promise<Discount & { conflicts: Discount[] }> {
    const current = await this.pricing.findDiscount(id);
    if (!current) throw AppError.notFound('Discount', id);
    const kind = dto.kind ?? current.kind;
    this.assertDiscount(
      kind,
      dto.value ?? current.value,
      dto.validFrom ?? current.validFrom.toISOString(),
      dto.validTo === undefined ? current.validTo?.toISOString() : dto.validTo,
    );
    const updated = await this.pricing.updateDiscount(id, {
      ...dto,
      validFrom: dto.validFrom ? new Date(dto.validFrom) : undefined,
      validTo: dto.validTo === undefined ? undefined : dto.validTo ? new Date(dto.validTo) : null,
    });
    if (!updated) throw AppError.notFound('Discount', id);
    const others = await this.pricing.listDiscounts({
      serviceId: updated.serviceId ?? undefined,
      now: this.clock.now(),
    });
    return { ...updated, conflicts: findConflictingDiscounts(updated, others) };
  }

  async removeDiscount(id: string): Promise<void> {
    if (!(await this.pricing.updateDiscount(id, { deletedAt: this.clock.now(), isActive: false })))
      throw AppError.notFound('Discount', id);
  }

  private async requireTier(id: string): Promise<PricingTier> {
    const t = await this.pricing.findTier(id);
    if (!t) throw AppError.notFound('Pricing tier', id);
    return t;
  }

  private assertRange(min: number, max: number | null | undefined): void {
    if (max !== null && max !== undefined && max < min) {
      throw new AppError('VALIDATION_FAILED', 'Maximum price must be at least the minimum', {
        fields: { maxAmountMinor: ['Must be ≥ amount'] },
      });
    }
  }

  private assertDiscount(kind: 'percent' | 'fixed', value: number, from: string, to?: string | null): void {
    if (kind === 'percent' && (value <= 0 || value > 100)) {
      throw new AppError('VALIDATION_FAILED', 'Percent discounts must be between 0 and 100', {
        fields: { value: ['0 < value ≤ 100'] },
      });
    }
    if (to && new Date(to).getTime() <= new Date(from).getTime()) {
      throw new AppError('VALIDATION_FAILED', 'Discount must end after it starts', {
        fields: { validTo: ['Must be after validFrom'] },
      });
    }
  }
}
