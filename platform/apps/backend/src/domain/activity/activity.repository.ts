import type { ManualActivityKind, SalesActivityKind } from '@nxtgen/shared-types';

/** One line on a quotation, lead or visit timeline. Append-only (the database refuses edits). */
export interface SalesActivity {
  id: string;
  kind: SalesActivityKind;
  body: string;
  meta: Record<string, unknown>;
  authorId: string | null;
  authorName: string | null;
  createdAt: Date;
}

export type ActivitySubject = { quotationId: string } | { leadId: string } | { visitId: string };

export interface ActivityRepository {
  /** A note written by the signed-in user (the database checks the author and that they may see the subject). */
  add(subject: ActivitySubject, note: { kind: ManualActivityKind; body: string }): Promise<SalesActivity>;
  /** A system line with no author (public submissions; the API's own database role only). */
  addSystem(subject: ActivitySubject, body: string, meta?: Record<string, unknown>): Promise<void>;
  list(subject: ActivitySubject): Promise<SalesActivity[]>;
}
