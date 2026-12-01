import { createHash, createHmac, randomBytes } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import type { Hasher } from '../../application/ports/hasher.port';
import { ENV, type Env } from '../../shared/config/env';

@Injectable()
export class CryptoHasher implements Hasher {
  constructor(@Inject(ENV) private readonly env: Env) {}
  hashIp(ip: string | undefined): string | null {
    return ip ? createHmac('sha256', this.env.IP_HASH_SALT).update(ip).digest('hex') : null;
  }
  hashToken(token: string): string {
    return createHash('sha256').update(token).digest('hex');
  }
  randomToken(): string {
    return randomBytes(24).toString('base64url');
  }
}
