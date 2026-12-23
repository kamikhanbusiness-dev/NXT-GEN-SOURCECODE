import { normalizeAttribution } from '@nxtgen/shared-types';
import type { Env } from '../../shared/config/env';

const hostOf = (origin: string) => {
  try {
    return new URL(origin).hostname;
  } catch {
    return '';
  }
};

/**
 * Attribution sent by the website, cleaned (known keys, capped lengths, our own pages never count as a
 * referrer) with the derived `channel` added. `form` is set by the API, never taken from the browser.
 */
export function websiteAttribution(
  raw: unknown,
  env: Pick<Env, 'SITE_URL' | 'CORS_PUBLIC_ORIGINS'>,
  form?: string,
): Record<string, string> {
  const own = [env.SITE_URL, ...env.CORS_PUBLIC_ORIGINS].map(hostOf).filter(Boolean);
  return { ...normalizeAttribution(raw, own), ...(form ? { form } : {}) };
}
