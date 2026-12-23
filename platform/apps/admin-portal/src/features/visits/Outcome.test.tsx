import { describe, expect, it } from 'vitest';
import { outcomeDetail, outcomeSummary, parsePounds } from './Outcome';

describe('parsePounds', () => {
  it('reads pounds as typed by a person', () => {
    expect(parsePounds('2450')).toBe(245_000);
    expect(parsePounds('£2,450')).toBe(245_000);
    expect(parsePounds(' 2450.5 ')).toBe(245_050);
    expect(parsePounds('0.99')).toBe(99);
    expect(parsePounds('1000000')).toBe(100_000_000);
  });
  it('refuses anything that is not an amount', () => {
    expect(parsePounds('')).toBeUndefined();
    expect(parsePounds('abc')).toBeUndefined();
    expect(parsePounds('-5')).toBeUndefined();
    expect(parsePounds('12.345')).toBeUndefined();
    expect(parsePounds('1000000.01')).toBeUndefined();
  });
});

describe('outcome text', () => {
  it('summarises each outcome', () => {
    expect(outcomeSummary({ outcome: 'won', jobValuePence: 420_000, lostReason: null })).toBe('Won · £4,200');
    expect(outcomeSummary({ outcome: 'lost', jobValuePence: null, lostReason: 'price' })).toBe('Lost · Price too high');
    expect(outcomeSummary({ outcome: null, jobValuePence: null, lostReason: null })).toBe('Not recorded yet');
    expect(outcomeDetail({ outcome: 'no_decision', jobValuePence: null, lostReason: null })).toBe('');
  });
});
