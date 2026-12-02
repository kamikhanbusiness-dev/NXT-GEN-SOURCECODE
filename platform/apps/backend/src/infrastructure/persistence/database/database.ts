import { Inject, Injectable, Logger, type OnApplicationShutdown } from '@nestjs/common';
import { Kysely, PostgresDialect, sql, type Transaction } from 'kysely';
import { Pool, types } from 'pg';
import { ENV, type Env } from '../../../shared/config/env';
import { RequestContextStore, type Actor, type DbMode } from '../../../shared/context/request-context';
import type { DB } from './db.types';

// int8 → number (money in minor units and identity ids stay far below 2^53).
types.setTypeParser(20, (v) => Number(v));
// numeric → number (ratings, quantities, discount values; all small, fixed precision).
types.setTypeParser(1700, (v) => Number(v));
// date → plain 'YYYY-MM-DD' string (no timezone shifting).
types.setTypeParser(1082, (v) => v);

export type Executor = Kysely<DB> | Transaction<DB>;

/**
 * Owns the pool and hands repositories the right executor: the request's transaction
 * (with RLS role + JWT claims applied) when inside a request, otherwise the root connection
 * (background jobs, run as nxtgen_api).
 */
@Injectable()
export class Database implements OnApplicationShutdown {
  readonly root: Kysely<DB>;
  private readonly pool: Pool;
  private readonly log = new Logger(Database.name);

  constructor(@Inject(ENV) env: Env) {
    this.pool = new Pool({
      connectionString: env.DATABASE_URL,
      max: env.DATABASE_POOL_MAX,
      // Always verify the server certificate; DATABASE_SSL_CA, when set, is the only CA trusted (Supabase's
      // private root) instead of the system roots. Keep sslmode out of DATABASE_URL: pg lets URL params override this object.
      ssl: env.DATABASE_SSL ? { rejectUnauthorized: true, ca: env.DATABASE_SSL_CA } : undefined,
      application_name: 'nxtgen-api',
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
    });
    // An idle pooled connection can be killed by the server (restart, failover, maintenance: 57P01).
    // pg emits 'error' on the pool; unhandled, that crashes the process. The pool already discards the
    // broken client and opens a new one on next use, so log and carry on.
    this.pool.on('error', (err) => {
      this.log.warn(
        `idle database connection dropped (${(err as { code?: string }).code ?? 'unknown'}): ${err.message}`,
      );
    });
    this.root = new Kysely<DB>({ dialect: new PostgresDialect({ pool: this.pool }) });
  }

  /** The executor repositories must use. */
  get db(): Executor {
    return (RequestContextStore.get()?.trx as Transaction<DB> | undefined) ?? this.root;
  }

  /**
   * Runs `fn` in one transaction with the Postgres session shaped for the caller:
   *  - admin:       SET LOCAL ROLE authenticated + request.jwt.claims → RLS admin policies
   *  - public_read: SET LOCAL ROLE anon → only published rows/columns
   *  - api:         stays nxtgen_api (public submissions, jobs) → narrow grants
   */
  async withSession<T>(mode: DbMode, actor: Actor | undefined, requestId: string, fn: () => Promise<T>): Promise<T> {
    return this.root.transaction().execute(async (trx) => {
      const claims = actor
        ? JSON.stringify({ sub: actor.id, email: actor.email, role: 'authenticated', app_role: actor.role })
        : JSON.stringify({ role: mode === 'public_read' ? 'anon' : 'service' });
      const role = mode === 'admin' ? 'authenticated' : mode === 'public_read' ? 'anon' : null;
      // Must precede any query in the transaction.
      if (mode === 'public_read') await sql`set transaction read only`.execute(trx);
      await sql`select set_config('request.jwt.claims', ${claims}, true), set_config('app.request_id', ${requestId}, true)`.execute(
        trx,
      );
      if (role) await sql`select set_config('role', ${role}, true)`.execute(trx);
      const ctx = RequestContextStore.get();
      if (ctx) {
        const previous = ctx.trx;
        ctx.trx = trx;
        ctx.dbMode = mode;
        try {
          return await fn();
        } finally {
          ctx.trx = previous;
        }
      }
      return RequestContextStore.run({ requestId, actor, dbMode: mode, trx }, fn);
    });
  }

  private savepointSeq = 0;

  /** Runs fn inside a SAVEPOINT of the current transaction; a DB error rolls back only fn's work. */
  async savepoint<T>(fn: () => Promise<T>): Promise<T> {
    const trx = RequestContextStore.get()?.trx as Transaction<DB> | undefined;
    if (!trx) return fn();
    const name = sql.raw(`sp_${++this.savepointSeq}`);
    await sql`savepoint ${name}`.execute(trx);
    try {
      const result = await fn();
      await sql`release savepoint ${name}`.execute(trx);
      return result;
    } catch (e) {
      await sql`rollback to savepoint ${name}`.execute(trx);
      throw e;
    }
  }

  async contentRevision(): Promise<number> {
    const { rows } = await sql<{ revision: number }>`select revision from app.content_revision where id = 1`.execute(
      this.root,
    );
    return rows[0]?.revision ?? 0;
  }

  async ping(): Promise<boolean> {
    await sql`select 1`.execute(this.root);
    return true;
  }

  async onApplicationShutdown(): Promise<void> {
    await this.root.destroy();
  }
}
