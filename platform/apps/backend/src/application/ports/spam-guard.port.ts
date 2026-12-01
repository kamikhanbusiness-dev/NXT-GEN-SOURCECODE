export const SPAM_GUARD = Symbol('SpamGuard');

/** Verifies honeypot/time-trap/captcha. Implemented in presentation (needs HTTP + Turnstile). */
export interface SpamGuard {
  /** Returns 'silent_drop' for bots that should get a fake success. Throws SPAM_REJECTED otherwise. */
  check(input: { honeypot?: string; startedAt?: number; captchaToken?: string }): Promise<'ok' | 'silent_drop'>;
}
