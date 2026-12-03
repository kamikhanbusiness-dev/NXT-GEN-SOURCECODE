import { assertDueDate, assertVisitOpen, sourceIdOf } from './visit';

describe('visits', () => {
  it('refuses a due date in the past', () => {
    expect(() => assertDueDate('2026-12-02', '2026-12-03')).toThrow(/past/);
    expect(() => assertDueDate('2026-12-03', '2026-12-03')).not.toThrow();
  });
  it('can only change while scheduled', () => {
    expect(() => assertVisitOpen({ status: 'scheduled', reference: 'V-1' })).not.toThrow();
    expect(() => assertVisitOpen({ status: 'done', reference: 'V-1' })).toThrow(/done/);
  });
  it('knows its source id', () => {
    expect(sourceIdOf({ quotationId: 'q', leadId: null })).toBe('q');
    expect(sourceIdOf({ quotationId: null, leadId: 'l' })).toBe('l');
  });
});
