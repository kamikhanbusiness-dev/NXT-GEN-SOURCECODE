import { createHash } from 'node:crypto';
import { Inject, Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request, Response } from 'express';
import { from, of, switchMap, tap, type Observable } from 'rxjs';
import { PORTS } from '../../../application/ports/port.tokens';
import { type CacheStore } from '../../../application/ports/cache-store.port';
import { Database } from '../../../infrastructure/persistence/database/database';
import { ENV, type Env } from '../../../shared/config/env';
import { PUBLIC_CACHE } from '../decorators/route.decorators';

/**
 * Public read caching (ARCHITECTURE §3):
 *  1. ETag = route + content revision → If-None-Match answers 304 with one PK lookup.
 *  2. Server cache keyed by the same → no DB work for repeat hits on any replica (Redis).
 *  3. Cache-Control with stale-while-revalidate for CDNs and Next.js fetch caching.
 * Registered before DbSessionInterceptor so cache hits never open a transaction.
 */
@Injectable()
export class PublicCacheInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly database: Database,
    @Inject(PORTS.cache) private readonly cache: CacheStore,
    @Inject(ENV) private readonly env: Env,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const opts = this.reflector.get<{ maxAge?: number; swr?: number } | undefined>(PUBLIC_CACHE, context.getHandler());
    if (!opts) return next.handle();
    const req = context.switchToHttp().getRequest<Request>();
    const res = context.switchToHttp().getResponse<Response>();
    if (req.method !== 'GET' && req.method !== 'HEAD') return next.handle();

    return from(this.database.contentRevision()).pipe(
      switchMap((revision) => {
        const routeHash = createHash('sha1').update(req.originalUrl).digest('base64url').slice(0, 12);
        const etag = `W/"r${revision}-${routeHash}"`;
        const maxAge = opts.maxAge ?? this.env.PUBLIC_CACHE_MAX_AGE;
        const swr = opts.swr ?? this.env.PUBLIC_CACHE_SWR;
        res.setHeader('ETag', etag);
        res.setHeader('Cache-Control', `public, max-age=${maxAge}, stale-while-revalidate=${swr}`);
        res.setHeader('X-Content-Revision', String(revision));
        res.setHeader('Vary', 'Origin');

        if (req.header('if-none-match') === etag) {
          res.status(304);
          return of(undefined);
        }
        const key = `public:${revision}:${req.originalUrl}`;
        return from(this.cache.get<unknown>(key)).pipe(
          switchMap((hit) => {
            if (hit !== undefined) {
              res.setHeader('X-Cache', 'HIT');
              return of(hit);
            }
            res.setHeader('X-Cache', 'MISS');
            return next.handle().pipe(tap((body) => void this.cache.set(key, body, Math.max(maxAge + swr, 60))));
          }),
        );
      }),
    );
  }
}
