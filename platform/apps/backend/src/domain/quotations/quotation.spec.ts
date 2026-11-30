import { transitionQuotation, totals } from './quotation';
import { NOW, expectDomain } from '../shared/testing';

describe('quotations (BUSINESS-RULES #14)', () => {
  const ctx = { now: NOW, itemCount: 1, validityDays: 30 };
  it('allows the happy path and stamps dates', () => {
    const p = transitionQuotation({ status: 'in_review', validUntil: null }, 'quoted', ctx);
    expect(p.validUntil).toBe('2026-12-31');
    expect(p.quotedAt).toEqual(NOW);
    expect(transitionQuotation({ status: 'quoted', validUntil: '2026-12-31' }, 'accepted', ctx).decidedAt).toEqual(NOW);
  });
  it('blocks invalid moves and quoting without items', () => {
    expectDomain(() => transitionQuotation({ status: 'new', validUntil: null }, 'accepted', ctx), 'INVALID_TRANSITION');
    expectDomain(
      () => transitionQuotation({ status: 'accepted', validUntil: null }, 'rejected', ctx),
      'INVALID_TRANSITION',
    );
    expectDomain(
      () => transitionQuotation({ status: 'in_review', validUntil: null }, 'quoted', { ...ctx, itemCount: 0 }),
      'INVALID_TRANSITION',
    );
  });
  it('totals lines', () => {
    expect(totals([{ unitAmountMinor: 100, quantity: 3, discountMinor: 50 }])).toEqual({
      subtotalMinor: 300,
      discountMinor: 50,
      totalMinor: 250,
    });
  });
});
