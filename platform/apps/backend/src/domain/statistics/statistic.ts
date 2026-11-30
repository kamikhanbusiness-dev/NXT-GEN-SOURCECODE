import { DomainError } from '../shared/domain-error';

export type ComputedMetric =
  | { kind: 'approved_reviews_count' }
  | { kind: 'average_rating' }
  | { kind: 'completed_appointments' }
  | { kind: 'accepted_quotations' }
  | { kind: 'years_since'; year: number };

/** Whitelisted metric parser (BUSINESS-RULES #19). Never builds SQL from admin input. */
export function parseMetric(metric: string): ComputedMetric {
  const years = /^years_since:(\d{4})$/.exec(metric);
  if (years) return { kind: 'years_since', year: Number(years[1]) };
  switch (metric) {
    case 'approved_reviews_count':
    case 'average_rating':
    case 'completed_appointments':
    case 'accepted_quotations':
      return { kind: metric };
    default:
      throw new DomainError('VALIDATION_FAILED', `Unknown metric "${metric}"`);
  }
}

export function yearsSince(year: number, now: Date): number {
  return Math.max(0, now.getUTCFullYear() - year);
}
