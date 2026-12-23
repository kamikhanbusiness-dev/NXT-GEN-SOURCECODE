import { describe, expect, it } from 'vitest';
import { businessToday, canMoveLead, isVisitOverdue, postcodeDistrict, quotationActions } from './sales';

describe('sales workflow', () => {
  it('offers the three review actions only on new quotations', () => {
    expect(quotationActions('new')).toEqual(['schedule', 'reject', 'expire']);
    expect(quotationActions('scheduled')).toEqual([]);
    expect(quotationActions('rejected')).toEqual([]);
    expect(quotationActions('expired')).toEqual([]);
  });

  it('moves leads forward only', () => {
    expect(canMoveLead('new', 'contacted')).toBe(true);
    expect(canMoveLead('new', 'visit_scheduled')).toBe(true);
    expect(canMoveLead('contacted', 'not_interested')).toBe(true);
    expect(canMoveLead('contacted', 'new')).toBe(false);
    expect(canMoveLead('not_interested', 'contacted')).toBe(false);
    expect(canMoveLead('visit_scheduled', 'not_interested')).toBe(false);
  });

  it('uses the London calendar date', () => {
    // 23:30 UTC on 30 June is already 1 July in London (BST)
    expect(businessToday(new Date('2026-06-30T23:30:00Z'))).toBe('2026-07-01');
    expect(businessToday(new Date('2026-12-31T23:30:00Z'))).toBe('2026-12-31');
  });

  it('flags scheduled visits past their due date as overdue', () => {
    expect(isVisitOverdue({ status: 'scheduled', dueDate: '2026-12-01' }, '2026-12-02')).toBe(true);
    expect(isVisitOverdue({ status: 'scheduled', dueDate: '2026-12-02' }, '2026-12-02')).toBe(false);
    expect(isVisitOverdue({ status: 'done', dueDate: '2026-12-01' }, '2026-12-02')).toBe(false);
  });
});

describe('postcodeDistrict', () => {
  it('takes the outward code of full postcodes, with or without a space', () => {
    expect(postcodeDistrict('NG15 6AB')).toBe('NG15');
    expect(postcodeDistrict('ng156ab')).toBe('NG15');
    expect(postcodeDistrict('NG2 7AA')).toBe('NG2');
    expect(postcodeDistrict('EC1A 1BB')).toBe('EC1A');
    expect(postcodeDistrict(' de1 3aa ')).toBe('DE1');
  });
  it('accepts a bare outward code', () => {
    expect(postcodeDistrict('NG24')).toBe('NG24');
  });
  it('returns null for empty or non-postcode input', () => {
    expect(postcodeDistrict(null)).toBeNull();
    expect(postcodeDistrict('')).toBeNull();
    expect(postcodeDistrict('Nottingham')).toBeNull();
  });
});
