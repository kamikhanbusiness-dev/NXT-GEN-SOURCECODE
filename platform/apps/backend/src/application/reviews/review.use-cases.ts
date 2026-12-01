import { Inject, Injectable } from '@nestjs/common';
import { scoreSpam, SPAM_THRESHOLD } from '../../domain/reviews/spam-scorer';
import { currentActor } from '../shared/current-actor';
import { unwrap } from '../shared/optimistic-lock';
import { PORTS } from '../ports/port.tokens';
import { type Clock } from '../ports/clock.port';
import { type EventPublisher } from '../ports/event-publisher.port';
import { type Hasher } from '../ports/hasher.port';
import { requestMeta } from '../shared/request-meta';
import { SPAM_GUARD, type SpamGuard } from '../ports/spam-guard.port';
import { CONTENT_PORTS } from '../ports/content-port.tokens';
import { type ContentStore, type Row } from '../ports/content-store.port';
import { type ReviewStore } from '../ports/review-store.port';
import { RESOURCES } from '../content/content.resources';
import type { ModerateReviewDto, PublicReviewDto } from '../content/content.dto';

// ---------------------------------------------------------------------------

@Injectable()
export class ReviewUseCases {
  constructor(
    @Inject(CONTENT_PORTS.store) private readonly store: ContentStore,
    @Inject(CONTENT_PORTS.reviews) private readonly reviews: ReviewStore,
    @Inject(PORTS.clock) private readonly clock: Clock,
    @Inject(PORTS.hasher) private readonly hasher: Hasher,
    @Inject(PORTS.events) private readonly events: EventPublisher,
    @Inject(SPAM_GUARD) private readonly spam: SpamGuard,
  ) {}

  async moderate(id: string, dto: ModerateReviewDto): Promise<Row> {
    return unwrap(
      await this.store.update(RESOURCES.reviews, id, dto.version, {
        status: dto.status,
        isSpam: dto.isSpam,
        rejectionReason: dto.status === 'rejected' ? dto.rejectionReason : null,
        moderatedBy: currentActor().id,
        moderatedAt: this.clock.now(),
      }),
      'Review',
      id,
    );
  }

  /** Public submission → pending queue, spam scored (BUSINESS-RULES #12). */
  async submit(dto: PublicReviewDto): Promise<{ received: true }> {
    const verdict = await this.spam.check({
      honeypot: dto.website,
      startedAt: dto.startedAt,
      captchaToken: dto.captchaToken,
    });
    if (verdict === 'silent_drop') return { received: true };
    const ipHash = this.hasher.hashIp(requestMeta().ip);
    const recent = ipHash ? await this.reviews.recentFromIp(ipHash, 24) : 0;
    const { score, reasons } = scoreSpam({
      body: dto.body,
      title: dto.title,
      authorName: dto.authorName,
      recentFromSameIp: recent,
      filledInMs: dto.startedAt ? Date.now() - dto.startedAt : undefined,
    });
    const { id } = await this.reviews.insertPublic({
      authorName: dto.authorName,
      authorEmail: dto.authorEmail ?? null,
      authorLocation: dto.authorLocation ?? '',
      rating: dto.rating,
      title: dto.title ?? '',
      body: dto.body,
      serviceId: dto.serviceId ?? null,
      isSpam: score >= SPAM_THRESHOLD,
      spamScore: score,
      spamReasons: reasons,
      ipHash,
    });
    if (score < SPAM_THRESHOLD) {
      await this.events.publish({
        topic: 'review.submitted',
        aggregateType: 'review',
        aggregateId: id,
        payload: { rating: dto.rating },
      });
    }
    return { received: true };
  }
}
