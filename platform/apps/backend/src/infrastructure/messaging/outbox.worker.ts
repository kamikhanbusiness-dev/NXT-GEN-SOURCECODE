import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import { sql } from 'kysely';
import { PORTS } from '../../application/ports/port.tokens';
import { type Notifier } from '../../application/ports/notifier.port';
import { ENV, type Env } from '../../shared/config/env';
import { Database } from '../persistence/database/database';
import { LandingRevalidator } from './landing-revalidator';
import { renderNotification } from './notification-templates';

const MAX_ATTEMPTS = 8;
const BATCH = 20;

/**
 * Drains outbox_events. Safe with N replicas: rows are claimed with FOR UPDATE SKIP LOCKED
 * and leased (locked_until) so a crashed worker's batch is retried. Exponential backoff,
 * dead-letter after MAX_ATTEMPTS. Also runs the nightly-ish housekeeping jobs.
 */
@Injectable()
export class OutboxWorker implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly log = new Logger(OutboxWorker.name);
  private timer?: NodeJS.Timeout;
  private revisionTimer?: NodeJS.Timeout;
  private housekeepingTimer?: NodeJS.Timeout;
  private running = false;

  constructor(
    private readonly database: Database,
    @Inject(PORTS.notifier) private readonly notifier: Notifier,
    @Inject(ENV) private readonly env: Env,
  ) {}

  onApplicationBootstrap(): void {
    if (this.env.OUTBOX_ENABLED) this.timer = setInterval(() => this.safely('outbox tick', () => this.tick()), 5_000);
    if (this.env.JOBS_ENABLED)
      this.housekeepingTimer = setInterval(() => this.safely('housekeeping', () => this.housekeeping()), 15 * 60_000);
    if (this.env.LANDING_REVALIDATE_WEBHOOK) {
      const revalidator = new LandingRevalidator(
        () => this.database.contentRevision(),
        this.env.LANDING_REVALIDATE_WEBHOOK,
        this.env.LANDING_REVALIDATE_SECRET ?? '',
        (m) => this.log.warn(m),
      );
      const notify = () => this.safely('landing revalidate', () => revalidator.notifyIfChanged());
      notify(); // right away on boot, then every 10 s
      this.revisionTimer = setInterval(notify, 10_000);
    }
  }

  /**
   * Timer callbacks must never reject: an unhandled rejection kills the process (Node >= 15),
   * so a database blip would take the whole API down. Log and let the next tick retry.
   */
  private safely(what: string, fn: () => Promise<unknown>): void {
    fn().catch((e: unknown) => this.log.error(`${what} failed (will retry): ${(e as Error).message}`));
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
    clearInterval(this.housekeepingTimer);
    clearInterval(this.revisionTimer);
  }

  async tick(): Promise<number> {
    if (this.running) return 0;
    this.running = true;
    try {
      const batch = await sql<{ id: number; topic: string; payload: Record<string, unknown>; attempts: number }>`
        update outbox_events e set status = 'processing', locked_until = now() + interval '2 minutes', attempts = e.attempts + 1
         where e.id in (
           select id from outbox_events
            where status in ('pending', 'processing') and available_at <= now()
              and (locked_until is null or locked_until < now())
            order by id
            limit ${BATCH}
            for update skip locked)
        returning e.id, e.topic, e.payload, e.attempts`.execute(this.database.root);

      for (const ev of batch.rows) {
        try {
          const payload = await this.enrich(ev.payload);
          for (const message of renderNotification(ev.topic, payload, this.env)) await this.notifier.send(message);
          await this.database.root
            .updateTable('outbox_events')
            .set({ status: 'done', processed_at: new Date(), locked_until: null, last_error: null })
            .where('id', '=', ev.id)
            .execute();
        } catch (e) {
          const dead = ev.attempts >= MAX_ATTEMPTS;
          const backoffMs = Math.min(2 ** ev.attempts * 15_000, 6 * 3_600_000);
          await this.database.root
            .updateTable('outbox_events')
            .set({
              status: dead ? 'dead' : 'pending',
              available_at: new Date(Date.now() + backoffMs),
              locked_until: null,
              last_error: String((e as Error).message).slice(0, 1000),
            })
            .where('id', '=', ev.id)
            .execute();
          this.log.warn(
            `outbox ${ev.id} (${ev.topic}) failed attempt ${ev.attempts}${dead ? ' → dead' : ''}: ${(e as Error).message}`,
          );
        }
      }
      return batch.rows.length;
    } finally {
      this.running = false;
    }
  }

  /** Resolve ids to addresses at send time (assignee may change email between publish and send). */
  private async enrich(payload: Record<string, unknown>): Promise<Record<string, unknown>> {
    // lead.created carries only the id: add who it is for the office alert.
    if (typeof payload.leadId === 'string' && !payload.fullName) {
      const l = await this.database.root
        .selectFrom('leads')
        .select(['full_name', 'email', 'phone', 'postcode', 'message'])
        .where('id', '=', payload.leadId)
        .executeTakeFirst();
      if (l)
        return {
          ...payload,
          fullName: l.full_name,
          email: l.email,
          phone: l.phone,
          postcode: l.postcode,
          message: l.message,
        };
    }
    if (typeof payload.assigneeId === 'string' && !payload.assigneeEmail) {
      const u = await this.database.root
        .selectFrom('admin_users')
        .select('email')
        .where('id', '=', payload.assigneeId)
        .executeTakeFirst();
      return { ...payload, assigneeEmail: u?.email };
    }
    return payload;
  }

  /** Expires quotations whose validity has passed (BUSINESS-RULES #14). Idempotent. */
  async housekeeping(): Promise<void> {
    try {
      const r = await sql`update quotations set status = 'expired'
                           where status in ('new','in_review','quoted') and valid_until < current_date and deleted_at is null`.execute(
        this.database.root,
      );
      if (Number(r.numAffectedRows ?? 0) > 0) this.log.log(`expired ${r.numAffectedRows} quotation(s)`);
    } catch (e) {
      this.log.error(`housekeeping failed: ${(e as Error).message}`);
    }
  }
}
