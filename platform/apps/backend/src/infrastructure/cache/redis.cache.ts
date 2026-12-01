import { type OnModuleDestroy } from '@nestjs/common';
import type { CacheStore } from '../../application/ports/cache-store.port';

export class RedisCache implements CacheStore, OnModuleDestroy {
  constructor(private readonly redis: import('ioredis').Redis) {}
  async get<T>(key: string): Promise<T | undefined> {
    const raw = await this.redis.get(`nxtgen:cache:${key}`);
    return raw ? (JSON.parse(raw) as T) : undefined;
  }
  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    await this.redis.set(`nxtgen:cache:${key}`, JSON.stringify(value), 'EX', ttlSeconds);
  }
  async onModuleDestroy(): Promise<void> {
    await this.redis.quit();
  }
}
