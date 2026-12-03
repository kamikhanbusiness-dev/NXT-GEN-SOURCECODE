import { Injectable } from '@nestjs/common';
import { sql, type Insertable } from 'kysely';
import type { ManualActivityKind } from '@nxtgen/shared-types';
import type { DB } from '../database/db.types';
import type { ActivityRepository, ActivitySubject, SalesActivity } from '../../../domain/activity/activity.repository';
import { Database } from '../database/database';
import { RequestContextStore } from '../../../shared/context/request-context';
import { json } from './repository.helpers';

const subjectColumn = (s: ActivitySubject) =>
  'quotationId' in s
    ? (['quotation_id', s.quotationId] as const)
    : 'leadId' in s
      ? (['lead_id', s.leadId] as const)
      : (['visit_id', s.visitId] as const);

@Injectable()
export class KyselyActivityRepository implements ActivityRepository {
  constructor(private readonly database: Database) {}

  async add(subject: ActivitySubject, note: { kind: ManualActivityKind; body: string }): Promise<SalesActivity> {
    const [col, id] = subjectColumn(subject);
    const actor = RequestContextStore.get()?.actor;
    const row = await this.database.db
      .insertInto('sales_activity')
      // RLS: the author must be the signed-in user, and they must be allowed to see the subject.
      .values({
        [col]: id,
        kind: note.kind,
        body: note.body,
        meta: json({}),
        author_id: actor?.id ?? null,
      } as Insertable<DB['sales_activity']>)
      .returningAll()
      .executeTakeFirstOrThrow();
    return {
      id: row.id,
      kind: row.kind,
      body: row.body,
      meta: row.meta as Record<string, unknown>,
      authorId: row.author_id,
      authorName: actor?.fullName ?? null,
      createdAt: row.created_at,
    };
  }

  async addSystem(subject: ActivitySubject, body: string, meta: Record<string, unknown> = {}): Promise<void> {
    const [col, id] = subjectColumn(subject);
    await this.database.db
      .insertInto('sales_activity')
      .values({ [col]: id, kind: 'system', body, meta: json(meta), author_id: null } as Insertable<
        DB['sales_activity']
      >)
      .execute();
  }

  async list(subject: ActivitySubject): Promise<SalesActivity[]> {
    const [col, id] = subjectColumn(subject);
    const rows = await this.database.db
      .selectFrom('sales_activity as a')
      .leftJoin('admin_users as u', 'u.id', 'a.author_id')
      .select(['a.id', 'a.kind', 'a.body', 'a.meta', 'a.author_id', 'a.created_at', 'u.full_name'])
      .where(sql.ref(`a.${col}`), '=', id)
      .orderBy('a.created_at', 'desc')
      .orderBy('a.id', 'desc')
      .limit(500)
      .execute();
    return rows.map((r) => ({
      id: r.id,
      kind: r.kind,
      body: r.body,
      meta: r.meta as Record<string, unknown>,
      authorId: r.author_id,
      authorName: r.full_name,
      createdAt: r.created_at,
    }));
  }
}
