import {
  priceLine,
  resolveActiveTier,
  resolveDiscount,
  findConflictingDiscounts,
  type Discount,
  type PricingTier,
} from './pricing';
import { d, NOW } from '../shared/testing';

const tier = (o: Partial<PricingTier> = {}): PricingTier => ({
  id: 't1',
  serviceId: 's1',
  tierCode: 'single',
  name: 'Single room',
  description: '',
  currency: 'GBP',
  unit: 'from',
  amountMinor: 160_000,
  maxAmountMinor: null,
  minQuantity: 1,
  features: [],
  isDefault: true,
  isActive: true,
  sortOrder: 0,
  effectiveFrom: d('2026-01-01'),
  effectiveTo: null,
  version: 1,
  ...o,
});

const discount = (o: Partial<Discount> = {}): Discount => ({
  id: 'd1',
  serviceId: 's1',
  pricingId: null,
  name: '10% off',
  code: null,
  kind: 'percent',
  value: 10,
  validFrom: d('2026-11-01'),
  validTo: d('2027-01-01'),
  priority: 0,
  stackable: false,
  isActive: true,
  ...o,
});

describe('pricing (BUSINESS-RULES #3, #6, #7)', () => {
  it('resolves the tier in effect, ignoring ended and future rows', () => {
    const old = tier({ id: 'old', effectiveTo: d('2026-11-15') });
    const current = tier({ id: 'cur', effectiveFrom: d('2026-11-15'), amountMinor: 170_000 });
    const future = tier({ id: 'fut', effectiveFrom: d('2027-01-01'), amountMinor: 180_000 });
    expect(resolveActiveTier([old, current, future], NOW)?.id).toBe('cur');
    expect(resolveActiveTier([old, current, future], d('2027-02-01'))?.id).toBe('fut');
  });

  it('ignores expired discounts and picks the best single non-stackable one', () => {
    const r = resolveDiscount(
      [
        discount({ id: 'exp', value: 50, validTo: d('2026-11-30') }),
        discount({ id: 'a', value: 10 }),
        discount({ id: 'b', kind: 'fixed', value: 25_000 }),
      ],
      { serviceId: 's1', pricingId: 't1' },
      200_000,
      NOW,
    );
    expect(r.applied.map((x) => x.id)).toEqual(['b']);
    expect(r.amountMinor).toBe(25_000);
  });

  it('stacks stackable discounts when they beat the best single one, never below zero', () => {
    const r = resolveDiscount(
      [
        discount({ id: 'a', value: 5, stackable: true }),
        discount({ id: 'b', value: 8, stackable: true }),
        discount({ id: 'c', value: 10 }),
      ],
      { serviceId: 's1', pricingId: 't1' },
      100_000,
      NOW,
    );
    expect(r.rule).toBe('stacked');
    expect(r.amountMinor).toBe(13_000);
    expect(
      resolveDiscount([discount({ kind: 'fixed', value: 999_999 })], { serviceId: 's1', pricingId: 't1' }, 1_000, NOW)
        .amountMinor,
    ).toBe(1_000);
  });

  it('only applies code discounts when the code is given', () => {
    const coded = discount({ code: 'WINTER10' });
    expect(resolveDiscount([coded], { serviceId: 's1', pricingId: 't1' }, 100_000, NOW).amountMinor).toBe(0);
    expect(resolveDiscount([coded], { serviceId: 's1', pricingId: 't1' }, 100_000, NOW, 'winter10').amountMinor).toBe(
      10_000,
    );
  });

  it('prices a line with surcharge, min quantity and a frozen snapshot', () => {
    const line = priceLine({
      tier: tier({ minQuantity: 2 }),
      quantity: 1,
      discounts: [discount()],
      at: NOW,
      surchargeMinor: 5_000,
    });
    expect(line.quantity).toBe(2);
    expect(line.unitAmountMinor).toBe(165_000);
    expect(line.discountMinor).toBe(33_000);
    expect(line.lineTotalMinor).toBe(297_000);
    expect(line.snapshot.tier.amountMinor).toBe(160_000);
    expect(line.snapshot.calculatedAt).toBe(NOW.toISOString());
  });

  it('flags overlapping non-stackable discounts in the same scope', () => {
    const a = discount({ id: 'a' });
    expect(
      findConflictingDiscounts(discount({ id: 'b', validFrom: d('2026-12-15'), validTo: null }), [a]).map((x) => x.id),
    ).toEqual(['a']);
    expect(findConflictingDiscounts(discount({ id: 'c', validFrom: d('2027-01-01') }), [a])).toEqual([]);
  });
});
