export interface DomainEvent {
  topic:
    | 'quotation.submitted'
    | 'estimate.emailed'
    | 'lead.created'
    | 'visit.assigned'
    | 'visit.completed'
    | 'review.submitted'
    | 'content.published';
  aggregateType: string;
  aggregateId: string;
  payload: Record<string, unknown>;
}

/** Writes to the transactional outbox (same transaction as the use case). */
export interface EventPublisher {
  publish(event: DomainEvent, opts?: { delayMs?: number }): Promise<void>;
}
