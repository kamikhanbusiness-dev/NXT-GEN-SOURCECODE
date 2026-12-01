import { AsyncLocalStorage } from 'node:async_hooks';
import type { AdminRole } from '@nxtgen/shared-types';

export interface Actor {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
}

/** How the request talks to Postgres (see ARCHITECTURE §2). */
export type DbMode = 'admin' | 'public_read' | 'api';

export interface RequestContext {
  requestId: string;
  actor?: Actor;
  ip?: string;
  userAgent?: string;
  dbMode?: DbMode;
  /** Open DB transaction for this request (typed by infrastructure/database/db-context.ts). */
  trx?: unknown;
}

const storage = new AsyncLocalStorage<RequestContext>();

export const RequestContextStore = {
  run<T>(ctx: RequestContext, fn: () => T): T {
    return storage.run(ctx, fn);
  },
  get(): RequestContext | undefined {
    return storage.getStore();
  },
  /** Mutates the current context (e.g. guard attaches the actor). */
  patch(patch: Partial<RequestContext>): void {
    const ctx = storage.getStore();
    if (ctx) Object.assign(ctx, patch);
  },
};
