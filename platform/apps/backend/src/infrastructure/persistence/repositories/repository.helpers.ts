import type { Versioned } from '../../../domain/shared/repository';
import type { Executor } from '../database/database';
import type { DB } from '../database/db.types';

/** Escapes LIKE wildcards in user input (values are still bound as parameters). */
export const likePattern = (q: string): string => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Strips keys whose value is `undefined` so partial patches don't null out columns. */
export function defined<T extends Record<string, unknown>>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}

/** JSON columns: Kysely + pg need objects/arrays serialised explicitly. */
export const json = (v: unknown): string => JSON.stringify(v ?? null);

/**
 * Optimistic-locking update (BUSINESS-RULES #13): `WHERE id = $1 AND version = $2`.
 * Zero rows → re-read to tell "someone else changed it" from "gone / not visible".
 */
export async function versionedUpdate<T>(
  db: Executor,
  table: keyof DB,
  id: string,
  expectedVersion: number,
  values: Record<string, unknown>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- rows of a table chosen at runtime
  map: (row: any) => T,
): Promise<Versioned<T>> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- Kysely cannot type a runtime table name
  const anyDb = db as any;
  const row = await anyDb
    .updateTable(table)
    .set(defined(values))
    .where('id', '=', id)
    .where('version', '=', expectedVersion)
    .returningAll()
    .executeTakeFirst();
  if (row) return { kind: 'ok', value: map(row) };
  const current = await anyDb.selectFrom(table).selectAll().where('id', '=', id).executeTakeFirst();
  return current ? { kind: 'conflict', current: map(current) } : { kind: 'not_found' };
}
