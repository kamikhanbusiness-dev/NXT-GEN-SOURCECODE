import type { CacheStore } from '../../application/ports/cache-store.port';

// ---------------------------------------------------------------------------
// Cache: in-memory (single replica / dev) or Redis (shared). Keys include the content
// revision, so invalidation is implicit and TTL only bounds memory.
// ---------------------------------------------------------------------------

export class MemoryCache implements CacheStore {
  private readonly store = new Map<string, { v: unknown; exp: number }>();
  constructor(private readonly maxEntries = 2000) {}
  async get<T>(key: string): Promise<T | undefined> {
    const hit = this.store.get(key);
    if (!hit) return undefined;
    if (hit.exp < Date.now()) {
      this.store.delete(key);
      return undefined;
    }
    return hit.v as T;
  }
  async set<T>(key: string, value: T, ttlSeconds: number): Promise<void> {
    if (this.store.size >= this.maxEntries) {
      const oldest = this.store.keys().next().value;
      if (oldest !== undefined) this.store.delete(oldest);
    }
    this.store.set(key, { v: value, exp: Date.now() + ttlSeconds * 1000 });
  }
}
