import { assertReviewable } from './quotation';

describe('quotation review', () => {
  it('allows review actions on new quotations', () => {
    expect(() => assertReviewable({ status: 'new', reference: 'Q-2026-000001' })).not.toThrow();
  });

  it.each(['scheduled', 'rejected', 'expired'] as const)('refuses them once %s', (status) => {
    expect(() => assertReviewable({ status, reference: 'Q-2026-000001' })).toThrow(/already/);
  });
});
