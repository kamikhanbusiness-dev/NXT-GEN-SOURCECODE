export interface ActivityNote {
  id: string;
  kind: string;
  body: string;
  meta: Record<string, unknown>;
  authorId: string | null;
  authorName: string | null;
  createdAt: Date;
}

export type NoteSubject = { leadId: string } | { quotationId: string } | { appointmentId: string };

export interface ActivityRepository {
  add(
    subject: NoteSubject,
    note: { kind: string; body: string; meta?: Record<string, unknown>; authorId?: string | null },
  ): Promise<ActivityNote>;
  list(subject: NoteSubject): Promise<ActivityNote[]>;
}
