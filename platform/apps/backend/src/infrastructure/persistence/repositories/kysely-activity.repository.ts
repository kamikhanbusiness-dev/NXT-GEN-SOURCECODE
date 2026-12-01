import { Injectable } from '@nestjs/common';
import { sql, type Insertable } from 'kysely';
import type { DB } from '../database/db.types';
import type { ActivityNote, ActivityRepository, NoteSubject } from '../../../domain/activity/activity.repository';
import { Database } from '../database/database';
import { RequestContextStore } from '../../../shared/context/request-context';
import { json } from './repository.helpers';

// ---------------------------------------------------------------------------

const subjectColumn = (s: NoteSubject) =>
  'leadId' in s
    ? (['lead_id', s.leadId] as const)
    : 'quotationId' in s
      ? (['quotation_id', s.quotationId] as const)
      : (['appointment_id', s.appointmentId] as const);

@Injectable()
export class KyselyActivityRepository implements ActivityRepository {
  constructor(private readonly database: Database) {}

  async add(
    subject: NoteSubject,
    note: { kind: string; body: string; meta?: Record<string, unknown>; authorId?: string | null },
  ): Promise<ActivityNote> {
    const [col, id] = subjectColumn(subject);
    const row = await this.database.db
      .insertInto('activity_notes')
      // Default author = the signed-in admin (RLS requires author_id = auth user for admin inserts).
      .values({
        [col]: id,
        kind: note.kind,
        body: note.body,
        meta: json(note.meta ?? {}),
        author_id: note.authorId ?? RequestContextStore.get()?.actor?.id ?? null,
      } as Insertable<DB['activity_notes']>)
      .returningAll()
      .executeTakeFirstOrThrow();
    return {
      id: row.id,
      kind: row.kind,
      body: row.body,
      meta: row.meta as Record<string, unknown>,
      authorId: row.author_id,
      authorName: null,
      createdAt: row.created_at,
    };
  }

  async list(subject: NoteSubject): Promise<ActivityNote[]> {
    const [col, id] = subjectColumn(subject);
    const rows = await this.database.db
      .selectFrom('activity_notes as n')
      .leftJoin('admin_users as u', 'u.id', 'n.author_id')
      .select(['n.id', 'n.kind', 'n.body', 'n.meta', 'n.author_id', 'n.created_at', 'u.full_name'])
      .where(sql.ref(`n.${col}`), '=', id)
      .orderBy('n.created_at', 'desc')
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
