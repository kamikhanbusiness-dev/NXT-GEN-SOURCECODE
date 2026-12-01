import { Inject, Injectable } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import { ENV, type Env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/app-error';

export interface VerifiedToken extends JWTPayload {
  sub: string;
  email?: string;
  role?: string;
}

/**
 * Verifies Supabase access tokens.
 *  - Asymmetric signing keys (ES256/RS256) via the project's JWKS: preferred, keys rotate without redeploys.
 *  - Legacy symmetric HS256 secret: local CLI / CI only.
 * Role is NEVER taken from the token. RolesGuard loads it from admin_users.
 */
@Injectable()
export class SupabaseJwtVerifier {
  private readonly jwks?: JWTVerifyGetKey;
  private readonly secret?: Uint8Array;
  private readonly issuer?: string;

  constructor(@Inject(ENV) private readonly env: Env) {
    const jwksUrl =
      env.SUPABASE_JWKS_URL ?? (env.SUPABASE_URL ? `${env.SUPABASE_URL}/auth/v1/.well-known/jwks.json` : undefined);
    if (jwksUrl) this.jwks = createRemoteJWKSet(new URL(jwksUrl), { cooldownDuration: 30_000, cacheMaxAge: 600_000 });
    if (env.SUPABASE_JWT_SECRET) this.secret = new TextEncoder().encode(env.SUPABASE_JWT_SECRET);
    this.issuer = env.SUPABASE_JWT_ISSUER ?? (env.SUPABASE_URL ? `${env.SUPABASE_URL}/auth/v1` : undefined);
  }

  async verify(token: string): Promise<VerifiedToken> {
    const opts = { audience: this.env.SUPABASE_JWT_AUDIENCE, issuer: this.issuer, clockTolerance: 5 };
    const alg = this.peekAlg(token);
    try {
      const { payload } =
        alg === 'HS256'
          ? await this.verifySymmetric(token, opts)
          : this.jwks
            ? await jwtVerify(token, this.jwks, { ...opts, algorithms: ['ES256', 'RS256', 'EdDSA'] })
            : (() => {
                throw new Error('No JWKS configured');
              })();
      if (!payload.sub) throw new Error('Token has no subject');
      return payload as VerifiedToken;
    } catch {
      throw new AppError('UNAUTHENTICATED', 'Your session has expired. Please sign in again.');
    }
  }

  private verifySymmetric(token: string, opts: { audience: string; issuer?: string; clockTolerance: number }) {
    if (!this.secret) throw new Error('HS256 not enabled');
    return jwtVerify(token, this.secret, { ...opts, algorithms: ['HS256'] });
  }

  private peekAlg(token: string): string | undefined {
    try {
      const header = JSON.parse(Buffer.from(token.split('.')[0] ?? '', 'base64url').toString('utf8')) as {
        alg?: string;
      };
      return header.alg;
    } catch {
      return undefined;
    }
  }
}
