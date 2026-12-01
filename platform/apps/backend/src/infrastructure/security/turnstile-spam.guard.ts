import { Inject, Injectable, Logger } from '@nestjs/common';
import type { SpamGuard } from '../../application/ports/spam-guard.port';
import { ENV, type Env } from '../../shared/config/env';
import { RequestContextStore } from '../../shared/context/request-context';
import { AppError } from '../../shared/errors/app-error';

/**
 * BUSINESS-RULES #12 for every public submission:
 *  honeypot filled      → silent drop (bots get a normal-looking success)
 *  submitted too fast   → 422 SPAM_REJECTED
 *  Turnstile (optional) → verified server-side with Cloudflare
 * Per-IP rate limiting is the throttler's job (see app.module.ts).
 */
@Injectable()
export class TurnstileSpamGuard implements SpamGuard {
  private readonly log = new Logger('SpamGuard');
  constructor(@Inject(ENV) private readonly env: Env) {}

  async check(input: { honeypot?: string; startedAt?: number; captchaToken?: string }): Promise<'ok' | 'silent_drop'> {
    if (input.honeypot && input.honeypot.trim() !== '') return 'silent_drop';
    if (input.startedAt !== undefined) {
      const elapsed = Date.now() - input.startedAt;
      if (elapsed < this.env.SUBMISSION_MIN_FILL_MS)
        throw new AppError('SPAM_REJECTED', 'That was very quick! Please check the form and try again.');
      if (elapsed > 24 * 3_600_000)
        throw new AppError('FORM_VERSION_STALE', 'This page has been open a long time. Please refresh and try again.');
    }
    if (this.env.TURNSTILE_SECRET) {
      if (!input.captchaToken) throw new AppError('SPAM_REJECTED', 'Please complete the verification');
      const body = new URLSearchParams({ secret: this.env.TURNSTILE_SECRET, response: input.captchaToken });
      const ip = RequestContextStore.get()?.ip;
      if (ip) body.set('remoteip', ip);
      try {
        const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          method: 'POST',
          body,
          signal: AbortSignal.timeout(5000),
        });
        const out = (await res.json()) as { success: boolean };
        if (!out.success) throw new AppError('SPAM_REJECTED', 'Verification failed. Please try again.');
      } catch (e) {
        if (e instanceof AppError) throw e;
        // Fail open on Cloudflare outages: losing a real lead costs more than one spam message.
        this.log.warn(`Turnstile unreachable, allowing submission: ${(e as Error).message}`);
      }
    }
    return 'ok';
  }
}
