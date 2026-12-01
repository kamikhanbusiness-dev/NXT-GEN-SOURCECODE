import type { PriceUnit } from '@nxtgen/shared-types';
import { DomainError } from '../shared/domain-error';

export interface PricingTier {
  id: string;
  serviceId: string;
  tierCode: string;
  name: string;
  description: string;
  currency: string;
  unit: PriceUnit;
  amountMinor: number;
  maxAmountMinor: number | null;
  minQuantity: number;
  features: string[];
  isDefault: boolean;
  isActive: boolean;
  sortOrder: number;
  effectiveFrom: Date;
  effectiveTo: Date | null;
  version: number;
}

export interface Discount {
  id: string;
  serviceId: string | null;
  pricingId: string | null;
  name: string;
  code: string | null;
  kind: 'percent' | 'fixed';
  /** percent (0,100] or fixed amount in minor units */
  value: number;
  validFrom: Date;
  validTo: Date | null;
  priority: number;
  stackable: boolean;
  isActive: boolean;
}

export const isEffective = (from: Date, to: Date | null, at: Date): boolean =>
  from.getTime() <= at.getTime() && (to === null || to.getTime() > at.getTime());

/** The tier in force at `at`. Prefers the requested code, then the default tier, then lowest sort order. */
export function resolveActiveTier(tiers: PricingTier[], at: Date, tierCode?: string): PricingTier | undefined {
  // Newest first: deterministic even if overlapping rows slip past the DB EXCLUDE constraint.
  const live = tiers
    .filter((t) => t.isActive && isEffective(t.effectiveFrom, t.effectiveTo, at))
    .sort((a, b) => b.effectiveFrom.getTime() - a.effectiveFrom.getTime());
  if (tierCode) return live.find((t) => t.tierCode === tierCode);
  return (
    live.find((t) => t.isDefault) ??
    [...live].sort((a, b) => a.sortOrder - b.sortOrder || b.effectiveFrom.getTime() - a.effectiveFrom.getTime())[0]
  );
}

const savingOf = (d: Discount, gross: number): number =>
  d.kind === 'percent' ? Math.round((gross * d.value) / 100) : Math.round(d.value);

export interface DiscountResolution {
  amountMinor: number;
  applied: Pick<Discount, 'id' | 'name' | 'kind' | 'value' | 'code'>[];
  rule: 'none' | 'best_single' | 'stacked';
}

/**
 * BUSINESS-RULES #7. Expired and future discounts are ignored. Stackable discounts add up;
 * that total competes with the best single non-stackable discount; the larger saving wins
 * (ties go to the higher priority). Never discounts below zero.
 */
export function resolveDiscount(
  discounts: Discount[],
  scope: { serviceId: string; pricingId: string },
  grossMinor: number,
  at: Date,
  code?: string,
): DiscountResolution {
  const applicable = discounts.filter(
    (d) =>
      d.isActive &&
      isEffective(d.validFrom, d.validTo, at) &&
      (d.code === null || (code !== undefined && d.code === code.toUpperCase())) &&
      (d.pricingId === null || d.pricingId === scope.pricingId) &&
      (d.serviceId === null || d.serviceId === scope.serviceId),
  );
  if (applicable.length === 0 || grossMinor <= 0) return { amountMinor: 0, applied: [], rule: 'none' };

  const pick = (d: Discount) => ({ id: d.id, name: d.name, kind: d.kind, value: d.value, code: d.code });
  const stackable = applicable.filter((d) => d.stackable);
  const stackedTotal = stackable.reduce((sum, d) => sum + savingOf(d, grossMinor), 0);

  const singles = applicable
    .filter((d) => !d.stackable)
    .map((d) => ({ d, saving: savingOf(d, grossMinor) }))
    .sort((a, b) => b.saving - a.saving || b.d.priority - a.d.priority);
  const best = singles[0];

  if (best && best.saving >= stackedTotal) {
    return { amountMinor: Math.min(best.saving, grossMinor), applied: [pick(best.d)], rule: 'best_single' };
  }
  return { amountMinor: Math.min(stackedTotal, grossMinor), applied: stackable.map(pick), rule: 'stacked' };
}

export interface PricedLine {
  description: string;
  quantity: number;
  unit: PriceUnit;
  unitAmountMinor: number;
  discountMinor: number;
  lineTotalMinor: number;
  currency: string;
  /** Frozen copy stored on quotation_items.snapshot (BUSINESS-RULES #3). */
  snapshot: {
    calculatedAt: string;
    currency: string;
    tier: Pick<
      PricingTier,
      'id' | 'tierCode' | 'name' | 'unit' | 'amountMinor' | 'maxAmountMinor' | 'effectiveFrom' | 'effectiveTo'
    >;
    surchargeMinor: number;
    discount: DiscountResolution;
  };
}

/** Prices one line. `surchargeMinor` comes from the service × area coverage row. */
export function priceLine(input: {
  tier: PricingTier;
  quantity?: number;
  discounts: Discount[];
  at: Date;
  surchargeMinor?: number;
  code?: string;
}): PricedLine {
  const { tier, at } = input;
  const quantity = Math.max(input.quantity ?? 1, tier.minQuantity);
  if (!Number.isFinite(quantity) || quantity <= 0)
    throw new DomainError('VALIDATION_FAILED', 'Quantity must be positive');

  const surcharge = input.surchargeMinor ?? 0;
  const unitAmount = tier.amountMinor + surcharge;
  const gross = Math.round(unitAmount * quantity);
  const discount = resolveDiscount(
    input.discounts,
    { serviceId: tier.serviceId, pricingId: tier.id },
    gross,
    at,
    input.code,
  );

  return {
    description: tier.name,
    quantity,
    unit: tier.unit,
    unitAmountMinor: unitAmount,
    discountMinor: discount.amountMinor,
    lineTotalMinor: gross - discount.amountMinor,
    currency: tier.currency,
    snapshot: {
      calculatedAt: at.toISOString(),
      currency: tier.currency,
      tier: {
        id: tier.id,
        tierCode: tier.tierCode,
        name: tier.name,
        unit: tier.unit,
        amountMinor: tier.amountMinor,
        maxAmountMinor: tier.maxAmountMinor,
        effectiveFrom: tier.effectiveFrom,
        effectiveTo: tier.effectiveTo,
      },
      surchargeMinor: surcharge,
      discount,
    },
  };
}

/**
 * Finds discounts that would compete with `candidate` (same scope, overlapping period,
 * both non-stackable). Not an error, but the admin UI shows it as a warning.
 */
export function findConflictingDiscounts(candidate: Discount, existing: Discount[]): Discount[] {
  const end = (d: Discount) => d.validTo?.getTime() ?? Number.POSITIVE_INFINITY;
  return existing.filter(
    (d) =>
      d.id !== candidate.id &&
      d.isActive &&
      !d.stackable &&
      !candidate.stackable &&
      d.serviceId === candidate.serviceId &&
      d.pricingId === candidate.pricingId &&
      d.validFrom.getTime() < end(candidate) &&
      candidate.validFrom.getTime() < end(d),
  );
}
