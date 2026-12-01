import { Module, type MiddlewareConsumer, type NestModule } from '@nestjs/common';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR, APP_PIPE } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { Redis } from 'ioredis';
import { LoggerModule } from 'nestjs-pino';
import { ENV, type Env } from './shared/config/env';
import { REDIS } from './infrastructure/cache/redis.client';
import { RedisThrottlerStorage } from './infrastructure/security/redis-throttler.storage';
import { AuthGuard } from './presentation/http/guards/auth.guard';
import { DbSessionInterceptor } from './presentation/http/interceptors/db-session.interceptor';
import { PublicCacheInterceptor } from './presentation/http/interceptors/public-cache.interceptor';
import { ApiExceptionFilter } from './presentation/http/filters/api-exception.filter';
import { RequestContextMiddleware } from './presentation/http/middleware/request-context.middleware';
import { globalValidationPipe } from './presentation/http/pipes/validation.pipe';
import { BookingsModule } from './modules/bookings.module';
import { PipelineModule } from './modules/pipeline.module';
import { CmsModule } from './modules/cms.module';
import { ContentModule } from './modules/content.module';
import { CoreModule } from './modules/core.module';
import { FormsModule } from './modules/forms.module';
import { LeadsModule } from './modules/leads.module';
import { PublicSiteModule } from './modules/public-site.module';
import { QuotationsModule } from './modules/quotations.module';
import { ServicesModule } from './modules/services.module';
import { SystemModule } from './modules/system.module';
import { UploadsModule } from './modules/uploads.module';

/** Composition root: cross-cutting HTTP pipeline + feature modules. */
@Module({
  imports: [
    CoreModule,
    LoggerModule.forRootAsync({
      inject: [ENV],
      useFactory: (env: Env) => ({
        pinoHttp: {
          level: env.LOG_LEVEL,
          transport:
            env.NODE_ENV === 'development' ? { target: 'pino-pretty', options: { singleLine: true } } : undefined,
          redact: ['req.headers.authorization', 'req.headers.cookie', 'req.body.token', 'req.body.captchaToken'],
          customProps: (req: IncomingMessage & { res?: ServerResponse }) => ({
            requestId: req.res?.getHeader('x-request-id'),
          }),
          autoLogging: { ignore: (req) => req.url === '/health' || req.url === '/ready' },
        },
      }),
    }),
    ThrottlerModule.forRootAsync({
      inject: [REDIS],
      useFactory: (redis: Redis | null) => ({
        throttlers: [{ name: 'default', ttl: 60_000, limit: 300 }],
        storage: redis ? new RedisThrottlerStorage(redis) : undefined,
      }),
    }),
    ServicesModule,
    FormsModule,
    LeadsModule,
    UploadsModule,
    QuotationsModule,
    BookingsModule,
    PipelineModule,
    ContentModule,
    CmsModule,
    PublicSiteModule,
    SystemModule,
  ],
  providers: [
    // Order matters: throttle → authenticate/authorise.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: AuthGuard },
    // Order matters: cache (may short-circuit) → DB session/transaction.
    { provide: APP_INTERCEPTOR, useClass: PublicCacheInterceptor },
    { provide: APP_INTERCEPTOR, useClass: DbSessionInterceptor },
    { provide: APP_PIPE, useValue: globalValidationPipe },
    { provide: APP_FILTER, useClass: ApiExceptionFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(RequestContextMiddleware).forRoutes('*path');
  }
}
