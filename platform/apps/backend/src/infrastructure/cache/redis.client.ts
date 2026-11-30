import { Redis } from 'ioredis';
import type { Env } from '../../shared/config/env';

/** DI token for the shared Redis connection (null when REDIS_URL is not set). */
export const REDIS = Symbol('REDIS');

export function createRedisClient(env: Env): Redis | null {
  return env.REDIS_URL ? new Redis(env.REDIS_URL, { lazyConnect: false, maxRetriesPerRequest: 2 }) : null;
}
