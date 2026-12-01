import 'reflect-metadata';
import type { Request } from 'express';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import helmet from 'helmet';
import type { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { loadEnv } from './shared/config/env';
import { buildOpenApi } from './openapi';

export async function createApp() {
  const env = loadEnv();
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.set('trust proxy', 1); // behind one load balancer: req.ip = client IP (rate limits, IP hashing)
  app.disable('x-powered-by');
  app.set('etag', false); // ETags come from PublicCacheInterceptor (content revision), not body hashes
  app.use(
    helmet({
      contentSecurityPolicy: env.SWAGGER_ENABLED ? false : undefined,
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.useBodyParser('json', { limit: '256kb' });
  app.enableShutdownHooks();

  // CORS: admin origins get credentials + every method; landing origins get public routes only.
  const admin = new Set(env.CORS_ADMIN_ORIGINS);
  const pub = new Set(env.CORS_PUBLIC_ORIGINS);
  app.enableCors((req: Request, cb: (e: Error | null, o: CorsOptions) => void) => {
    const origin: string | undefined = req.headers?.origin;
    const isPublicRoute = (req.url ?? '').startsWith('/public/');
    const allowed = !origin || admin.has(origin) || (isPublicRoute && pub.has(origin));
    cb(null, {
      origin: allowed ? (origin ?? false) : false,
      methods: isPublicRoute ? ['GET', 'POST'] : ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'],
      allowedHeaders: ['Authorization', 'Content-Type', 'If-None-Match', 'X-Request-Id'],
      exposedHeaders: ['ETag', 'X-Request-Id', 'X-Content-Revision', 'Content-Disposition'],
      credentials: admin.has(origin ?? ''),
      maxAge: 600,
    });
  });

  if (env.SWAGGER_ENABLED) {
    const { SwaggerModule } = await import('@nestjs/swagger');
    SwaggerModule.setup('docs', app, buildOpenApi(app), { jsonDocumentUrl: 'docs/openapi.json' });
  }
  return { app, env };
}

async function bootstrap() {
  const { app, env } = await createApp();
  await app.listen(env.PORT, '0.0.0.0');
}

if (require.main === module) void bootstrap();
