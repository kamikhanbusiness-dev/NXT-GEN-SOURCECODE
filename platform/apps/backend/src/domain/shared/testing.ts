import { DomainError } from './domain-error';

export const d = (s: string) => new Date(s);

export const NOW = d('2026-12-01T12:00:00Z');

export const expectDomain = (fn: () => unknown, code: string) => {
  try {
    fn();
  } catch (e) {
    expect(e).toBeInstanceOf(DomainError);
    expect((e as DomainError).code).toBe(code);
    return;
  }
  throw new Error(`expected ${code}`);
};
