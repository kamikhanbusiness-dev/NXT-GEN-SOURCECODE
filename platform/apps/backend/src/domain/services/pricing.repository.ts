import type { Discount, PricingTier } from './pricing';
import { Versioned } from '../shared/repository';

// ---------------------------------------------------------------------------
export type TierWrite = Partial<Omit<PricingTier, 'id' | 'serviceId' | 'version'>>;

export type DiscountWrite = Partial<Omit<Discount, 'id'>>;

export interface PriceHistoryEntry {
  changedAt: Date;
  changedBy: string | null;
  oldAmountMinor: number | null;
  newAmountMinor: number | null;
  effectiveFrom: Date | null;
  effectiveTo: Date | null;
}

export interface PricingRepository {
  listTiers(serviceId: string, opts?: { includeEnded?: boolean }): Promise<PricingTier[]>;
  findTier(id: string): Promise<PricingTier | null>;
  createTier(
    serviceId: string,
    data: TierWrite & Pick<PricingTier, 'tierCode' | 'name' | 'amountMinor'>,
  ): Promise<PricingTier>;
  updateTier(
    id: string,
    expectedVersion: number,
    patch: TierWrite & { deletedAt?: Date },
  ): Promise<Versioned<PricingTier>>;
  history(pricingId: string): Promise<PriceHistoryEntry[]>;
  listDiscounts(filter: { serviceId?: string; includeExpired?: boolean; now: Date }): Promise<Discount[]>;
  findDiscount(id: string): Promise<Discount | null>;
  createDiscount(data: DiscountWrite & Pick<Discount, 'name' | 'kind' | 'value' | 'validFrom'>): Promise<Discount>;
  updateDiscount(id: string, patch: DiscountWrite & { deletedAt?: Date }): Promise<Discount | null>;
  /** Everything needed to price lines for these services at `at`. */
  pricingContext(serviceIds: string[], at: Date): Promise<{ tiers: PricingTier[]; discounts: Discount[] }>;
  coverageSurcharge(serviceId: string, areaId: string): Promise<{ isEnabled: boolean; surchargeMinor: number } | null>;
  /** Most specific active area whose postcode prefixes match the outward code (NG10 ≠ NG1). */
  findAreaForPostcode(postcode: string): Promise<{ id: string; name: string } | null>;
  /** Service by id or slug (public forms submit slugs). */
  findServiceRef(idOrSlug: string): Promise<{ id: string; name: string; status: string } | null>;
}
