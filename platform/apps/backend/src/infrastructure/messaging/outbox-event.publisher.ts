import { Injectable } from '@nestjs/common';
import type { DomainEvent, EventPublisher } from '../../application/ports/event-publisher.port';
import { Database } from '../persistence/database/database';
import { json } from '../persistence/repositories/repository.helpers';

/** Transactional outbox: rides the request transaction via Database.db. */
@Injectable()
export class OutboxEventPublisher implements EventPublisher {
  constructor(private readonly database: Database) {}
  async publish(event: DomainEvent, opts: { delayMs?: number } = {}): Promise<void> {
    await this.database.db
      .insertInto('outbox_events')
      .values({
        topic: event.topic,
        aggregate_type: event.aggregateType,
        aggregate_id: event.aggregateId,
        payload: json(event.payload),
        available_at: new Date(Date.now() + (opts.delayMs ?? 0)),
      })
      .execute();
  }
}
