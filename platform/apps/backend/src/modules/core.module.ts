import { Global, Logger, Module, type Provider } from '@nestjs/common';
import type { Redis } from 'ioredis';
import { ENV, loadEnv, type Env } from '../shared/config/env';
import { REPOSITORIES } from '../domain/shared/repository';
import { PORTS } from '../application/ports/port.tokens';
import { CONTENT_PORTS } from '../application/ports/content-port.tokens';
import { SPAM_GUARD } from '../application/ports/spam-guard.port';
import { Database } from '../infrastructure/persistence/database/database';
import { KyselyActivityRepository } from '../infrastructure/persistence/repositories/kysely-activity.repository';
import { KyselyContentStore } from '../infrastructure/persistence/repositories/kysely-content.store';
import { KyselyCoverageStore } from '../infrastructure/persistence/repositories/kysely-coverage.store';
import { KyselyDashboardReader } from '../infrastructure/persistence/repositories/kysely-dashboard.reader';
import { KyselySalesReportReader } from '../infrastructure/persistence/repositories/kysely-sales-report.reader';
import { KyselyFormRepository } from '../infrastructure/persistence/repositories/kysely-form.repository';
import { KyselyLeadRepository } from '../infrastructure/persistence/repositories/kysely-lead.repository';
import { KyselyPricingRepository } from '../infrastructure/persistence/repositories/kysely-pricing.repository';
import { KyselyPublicContentReader } from '../infrastructure/persistence/repositories/kysely-public-content.reader';
import { KyselyQuotationRepository } from '../infrastructure/persistence/repositories/kysely-quotation.repository';
import { KyselyReviewStore } from '../infrastructure/persistence/repositories/kysely-review.store';
import { KyselyServiceRepository } from '../infrastructure/persistence/repositories/kysely-service.repository';
import { KyselyVisitRepository } from '../infrastructure/persistence/repositories/kysely-visit.repository';
import { SupabaseJwtVerifier } from '../infrastructure/auth/supabase-jwt.verifier';
import { MemoryCache } from '../infrastructure/cache/memory.cache';
import { RedisCache } from '../infrastructure/cache/redis.cache';
import { createRedisClient, REDIS } from '../infrastructure/cache/redis.client';
import { OutboxEventPublisher } from '../infrastructure/messaging/outbox-event.publisher';
import { OutboxWorker } from '../infrastructure/messaging/outbox.worker';
import { ConsoleNotifier } from '../infrastructure/notifications/console.notifier';
import { ResendNotifier } from '../infrastructure/notifications/resend.notifier';
import { CryptoHasher } from '../infrastructure/security/crypto.hasher';
import { TurnstileSpamGuard } from '../infrastructure/security/turnstile-spam.guard';
import { SupabaseFileStorage } from '../infrastructure/storage/supabase-file.storage';
import { SystemClock } from '../infrastructure/system/system.clock';
import { KyselyMediaRepository } from '../infrastructure/persistence/repositories/kysely-media.repository';
import { KyselyPageRepository } from '../infrastructure/persistence/repositories/kysely-page.repository';
import { KyselyPostRepository } from '../infrastructure/persistence/repositories/kysely-post.repository';
import { KyselySiteRepository } from '../infrastructure/persistence/repositories/kysely-site.repository';
import { PreviewTokens } from '../application/preview/preview-tokens';

/**
 * Wires every port (domain repositories + application ports) to its infrastructure adapter.
 * Global: feature modules depend on the abstractions (tokens), never on these classes.
 */
const providers: Provider[] = [
  { provide: ENV, useFactory: () => loadEnv() },
  { provide: REDIS, useFactory: createRedisClient, inject: [ENV] },
  Database,
  SupabaseJwtVerifier,
  OutboxWorker,

  // Domain repositories
  { provide: REPOSITORIES.services, useClass: KyselyServiceRepository },
  { provide: REPOSITORIES.pricing, useClass: KyselyPricingRepository },
  { provide: REPOSITORIES.quotations, useClass: KyselyQuotationRepository },
  { provide: REPOSITORIES.activity, useClass: KyselyActivityRepository },
  { provide: REPOSITORIES.forms, useClass: KyselyFormRepository },
  { provide: REPOSITORIES.leads, useClass: KyselyLeadRepository },
  { provide: REPOSITORIES.visits, useClass: KyselyVisitRepository },
  { provide: REPOSITORIES.pages, useClass: KyselyPageRepository },
  { provide: REPOSITORIES.posts, useClass: KyselyPostRepository },
  { provide: REPOSITORIES.site, useClass: KyselySiteRepository },
  { provide: REPOSITORIES.media, useClass: KyselyMediaRepository },
  PreviewTokens,

  // Read models / content stores
  { provide: CONTENT_PORTS.store, useClass: KyselyContentStore },
  { provide: CONTENT_PORTS.coverage, useClass: KyselyCoverageStore },
  { provide: CONTENT_PORTS.reviews, useClass: KyselyReviewStore },
  { provide: CONTENT_PORTS.publicReader, useClass: KyselyPublicContentReader },
  { provide: CONTENT_PORTS.dashboard, useClass: KyselyDashboardReader },
  { provide: CONTENT_PORTS.salesReport, useClass: KyselySalesReportReader },

  // Application ports
  { provide: PORTS.clock, useClass: SystemClock },
  { provide: PORTS.hasher, useClass: CryptoHasher },
  { provide: PORTS.events, useClass: OutboxEventPublisher },
  { provide: PORTS.storage, useClass: SupabaseFileStorage },
  { provide: PORTS.uow, useExisting: Database },
  {
    provide: PORTS.cache,
    useFactory: (redis: Redis | null) => (redis ? new RedisCache(redis) : new MemoryCache()),
    inject: [REDIS],
  },
  {
    provide: PORTS.notifier,
    useFactory: (env: Env) => {
      const log = new Logger('Notifier');
      if (env.NODE_ENV === 'production' && !env.OUTBOX_ENABLED) {
        log.warn('OUTBOX_ENABLED is false — quotation/visit emails will not be sent');
      }
      if (env.NODE_ENV === 'production' && !env.BUSINESS_EMAIL) {
        log.warn('BUSINESS_EMAIL is unset — office alerts for quotes/leads/visits are skipped');
      }
      if (env.RESEND_API_KEY) {
        log.log(`Resend enabled (from ${env.EMAIL_FROM})`);
        return new ResendNotifier(env.RESEND_API_KEY, env.EMAIL_FROM);
      }
      if (env.NODE_ENV === 'production') {
        log.warn('RESEND_API_KEY is unset — emails are logged to the console only');
      }
      return new ConsoleNotifier();
    },
    inject: [ENV],
  },
  { provide: SPAM_GUARD, useClass: TurnstileSpamGuard },
];

@Global()
@Module({
  providers,
  exports: providers.map((p) => (typeof p === 'function' ? p : p.provide)),
})
export class CoreModule {}
