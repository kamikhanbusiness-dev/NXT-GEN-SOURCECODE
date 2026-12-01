import { createHmac, timingSafeEqual } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { ENV, type Env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/app-error';

export type PreviewKind = 'page' | 'post';

/**
 * Short-lived signed links that let the website render unpublished drafts (like WordPress "Preview").
 * Stateless: kind + slug + expiry, HMAC-SHA256. A link only works for the one item it was issued for.
 */
@Injectable()
export class PreviewTokens {
  constructor(@Inject(ENV) private readonly env: Env) {}

  issue(kind: PreviewKind, slug: string, ttlSeconds = 3600): { token: string; expiresAt: string } {
    const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
    const payload = Buffer.from(JSON.stringify({ k: kind, s: slug, e: exp })).toString('base64url');
    return { token: `${payload}.${this.sign(payload)}`, expiresAt: new Date(exp * 1000).toISOString() };
  }

  verify(token: string | undefined, kind: PreviewKind, slug: string): void {
    const [payload = '', sig = ''] = (token ?? '').split('.');
    const expected = this.sign(payload);
    const ok = sig.length === expected.length && timingSafeEqual(Buffer.from(sig), Buffer.from(expected));
    if (!ok) throw new AppError('FORBIDDEN', 'Invalid preview link');
    const { k, s, e } = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      k: string;
      s: string;
      e: number;
    };
    if (k !== kind || s !== slug) throw new AppError('FORBIDDEN', 'This preview link is for a different item');
    if (e * 1000 < Date.now())
      throw new AppError('FORBIDDEN', 'This preview link has expired. Open the preview again from the admin portal.');
  }

  private sign(payload: string): string {
    return createHmac('sha256', this.env.PREVIEW_TOKEN_SECRET).update(payload).digest('base64url');
  }
}
