import { Injectable } from '@nestjs/common';
import type { ReviewStore } from '../../../application/ports/review-store.port';
import { Database } from '../database/database';

@Injectable()
export class KyselyReviewStore implements ReviewStore {
  constructor(private readonly database: Database) {}

  async recentFromIp(ipHash: string, sinceHours: number): Promise<number> {
    const r = await this.database.db
      .selectFrom('reviews')
      .select((eb) => eb.fn.countAll<number>().as('n'))
      .where('ip_hash', '=', ipHash)
      .where('submitted_at', '>', new Date(Date.now() - sinceHours * 3_600_000))
      .executeTakeFirstOrThrow();
    return Number(r.n);
  }

  async insertPublic(r: Parameters<ReviewStore['insertPublic']>[0]): Promise<{ id: string }> {
    return this.database.db
      .insertInto('reviews')
      .values({
        author_name: r.authorName,
        author_email: r.authorEmail,
        author_location: r.authorLocation,
        rating: r.rating,
        title: r.title,
        body: r.body,
        service_id: r.serviceId,
        source: 'website',
        status: 'pending',
        is_spam: r.isSpam,
        spam_score: r.spamScore,
        spam_reasons: r.spamReasons,
        ip_hash: r.ipHash,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
  }
}
