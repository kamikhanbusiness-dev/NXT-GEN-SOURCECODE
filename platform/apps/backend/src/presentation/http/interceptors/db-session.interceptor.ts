import { Reflector } from '@nestjs/core';
import { DB_SESSION_MODE } from '../decorators/db-session.decorator';
import { Injectable, type CallHandler, type ExecutionContext, type NestInterceptor } from '@nestjs/common';
import type { Request } from 'express';
import { from, lastValueFrom, type Observable } from 'rxjs';
import { Database } from '../../../infrastructure/persistence/database/database';
import { RequestContextStore, type DbMode } from '../../../shared/context/request-context';

/**
 * One transaction per request with the Postgres session shaped for the caller
 * (ARCHITECTURE §2). Everything a use case writes commits or rolls back together.
 */
@Injectable()
export class DbSessionInterceptor implements NestInterceptor {
  constructor(
    private readonly database: Database,
    private readonly reflector: Reflector,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'http') return next.handle();
    const req = context.switchToHttp().getRequest<Request>();
    if (req.path === '/health' || req.path === '/ready') return next.handle();

    const ctx = RequestContextStore.get();
    const actor = ctx?.actor;
    const override = this.reflector.get<DbMode | undefined>(DB_SESSION_MODE, context.getHandler());
    const mode: DbMode =
      override ?? (actor ? 'admin' : req.method === 'GET' || req.method === 'HEAD' ? 'public_read' : 'api');
    return from(
      this.database.withSession(mode, actor, ctx?.requestId ?? 'none', () =>
        lastValueFrom(next.handle(), { defaultValue: undefined }),
      ),
    );
  }
}
