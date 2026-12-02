import { z } from 'zod';

const csv = z
  .string()
  .default('')
  .transform((s) =>
    s
      .split(',')
      .map((x) => x.trim())
      .filter(Boolean),
  );

const bool = z
  .enum(['true', 'false', '1', '0'])
  .default('false')
  .transform((v) => v === 'true' || v === '1');

const stripTrailingSlash = (u: string) => u.replace(/\/+$/, '');
const isLocalhost = (u: string) => /^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(u);

/** Every setting the API reads. Validated once at boot; the process exits on invalid config. */
export const envSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().default(4000),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

    /** Connection as the least-privilege `nxtgen_api` role (never the owner/service role). */
    DATABASE_URL: z.string().url(),
    DATABASE_POOL_MAX: z.coerce.number().int().min(1).max(100).default(10),
    DATABASE_SSL: bool,
    /**
     * PEM of the CA that signs the database certificate (Supabase: Database settings → SSL
     * Configuration → Download certificate). Supabase's CA is private, so verified TLS needs it.
     * Literal "\n" sequences are accepted for single-line env editors.
     */
    DATABASE_SSL_CA: z
      .string()
      .optional()
      .transform((v) => v?.replace(/\\n/g, '\n').trim())
      .refine((v) => v === undefined || v.includes('-----BEGIN CERTIFICATE-----'), 'Must be a PEM certificate'),

    SUPABASE_URL: z.string().url().optional(),
    /** Asymmetric signing keys (recommended). Defaults to `${SUPABASE_URL}/auth/v1/.well-known/jwks.json`. */
    SUPABASE_JWKS_URL: z.string().url().optional(),
    /** Legacy HS256 secret (local Supabase CLI, CI tests). */
    SUPABASE_JWT_SECRET: z.string().min(32).optional(),
    SUPABASE_JWT_ISSUER: z.string().optional(),
    SUPABASE_JWT_AUDIENCE: z.string().default('authenticated'),
    /** Server-only. Storage signed URLs and admin invites. Never expose to a browser. */
    SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),

    CORS_ADMIN_ORIGINS: csv,
    CORS_PUBLIC_ORIGINS: csv,

    REDIS_URL: z.string().url().optional(),
    PUBLIC_CACHE_MAX_AGE: z.coerce.number().int().default(60),
    PUBLIC_CACHE_SWR: z.coerce.number().int().default(600),

    /** Secret salt for hashing IP addresses (privacy: we never store raw IPs). */
    IP_HASH_SALT: z.string().min(16),
    /** Signs draft-preview links for the website. openssl rand -hex 32 */
    PREVIEW_TOKEN_SECRET: z.string().min(32).default('dev-only-preview-secret-change-me-0000000000'),
    /** Public website origin (preview links, sitemap). */
    SITE_URL: z
      .string()
      .url('Must be a full URL including https://')
      .default('http://localhost:3000')
      .transform(stripTrailingSlash),
    TURNSTILE_SECRET: z.string().optional(),
    SUBMISSION_MIN_FILL_MS: z.coerce.number().int().default(3000),

    BUSINESS_TIMEZONE: z.string().default('Europe/London'),
    BUSINESS_EMAIL: z.string().email().optional(),
    FORM_VERSION_GRACE_HOURS: z.coerce.number().int().min(0).default(24),
    QUOTATION_VALIDITY_DAYS: z.coerce.number().int().min(1).default(30),
    LEAD_DEDUPE_DAYS: z.coerce.number().int().min(1).default(90),
    BOOKING_CANCEL_CUTOFF_HOURS: z.coerce.number().int().min(0).default(24),

    RESEND_API_KEY: z.string().optional(),
    EMAIL_FROM: z.string().default('NXTGEN <no-reply@example.com>'),
    LANDING_REVALIDATE_WEBHOOK: z.string().url().optional(),
    LANDING_REVALIDATE_SECRET: z.string().optional(),
    ADMIN_PORTAL_URL: z
      .string()
      .url('Must be a full URL including https://')
      .default('http://localhost:5173')
      .transform(stripTrailingSlash),

    OUTBOX_ENABLED: bool,
    JOBS_ENABLED: bool,
    SWAGGER_ENABLED: bool,
  })
  .superRefine((env, ctx) => {
    if (!env.SUPABASE_JWKS_URL && !env.SUPABASE_URL && !env.SUPABASE_JWT_SECRET) {
      ctx.addIssue({ code: 'custom', message: 'Set SUPABASE_URL (JWKS) or SUPABASE_JWT_SECRET' });
    }
    if (env.NODE_ENV === 'production' && env.PREVIEW_TOKEN_SECRET.startsWith('dev-only')) {
      ctx.addIssue({ code: 'custom', message: 'Set PREVIEW_TOKEN_SECRET in production' });
    }
    if (env.DATABASE_SSL_CA && !env.DATABASE_SSL) {
      ctx.addIssue({
        code: 'custom',
        path: ['DATABASE_SSL'],
        message: 'DATABASE_SSL_CA is set but DATABASE_SSL is false',
      });
    }
    if (env.NODE_ENV === 'production' && isLocalhost(env.ADMIN_PORTAL_URL)) {
      ctx.addIssue({
        code: 'custom',
        path: ['ADMIN_PORTAL_URL'],
        message: 'Set ADMIN_PORTAL_URL to the deployed admin portal (https://...) in production',
      });
    }
    if (env.NODE_ENV === 'production' && isLocalhost(env.SITE_URL)) {
      ctx.addIssue({
        code: 'custom',
        path: ['SITE_URL'],
        message: 'Set SITE_URL to the public website (https://...) in production',
      });
    }
    if (env.NODE_ENV === 'production' && env.CORS_PUBLIC_ORIGINS.length === 0) {
      ctx.addIssue({ code: 'custom', message: 'CORS_PUBLIC_ORIGINS is required in production' });
    }
  });

export type Env = z.infer<typeof envSchema>;
export const ENV = Symbol('ENV');

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  // Hosting dashboards often save cleared fields as "": treat those as unset so defaults apply.
  const cleaned = Object.fromEntries(Object.entries(source).filter(([, v]) => v !== undefined && v.trim() !== ''));
  const parsed = envSchema.safeParse(cleaned);
  if (!parsed.success) {
    const lines = parsed.error.issues.map((i) => `  - ${i.path.join('.') || '(root)'}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n${lines.join('\n')}`);
  }
  return parsed.data;
}
