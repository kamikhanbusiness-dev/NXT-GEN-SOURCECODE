import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from '@nestjs/swagger';

export function buildOpenApi(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('NXTGEN Platform API')
    .setDescription(
      'Public endpoints (`/public/v1`) feed the landing page: cached, read-only, plus rate-limited submissions.\n' +
        'Admin endpoints (`/admin/v1`) require a Supabase access token (`Authorization: Bearer …`).\n\n' +
        'Errors always use `{ "error": { code, message, details?, requestId } }`. Mutations take `version` for optimistic locking.',
    )
    .setVersion('1.0.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' })
    .build();
  return SwaggerModule.createDocument(app, config, {
    operationIdFactory: (controller, method) => `${controller.replace(/Controller$/, '')}_${method}`,
  });
}

/** `node dist/openapi.js <out>`: writes the spec without opening a DB connection or port. */
async function main() {
  process.env.DATABASE_URL ??= 'postgres://openapi:openapi@127.0.0.1:1/openapi';
  process.env.SUPABASE_JWT_SECRET ??= 'openapi-generation-placeholder-secret-0000';
  process.env.IP_HASH_SALT ??= 'openapi-generation-placeholder';
  process.env.CORS_PUBLIC_ORIGINS ??= 'http://localhost:3000';
  const { NestFactory } = await import('@nestjs/core');
  const { AppModule } = await import('./app.module');
  const app = await NestFactory.create(AppModule, { logger: false, abortOnError: false });
  const doc = buildOpenApi(app);
  const out = resolve(process.argv[2] ?? 'openapi.json');
  writeFileSync(out, `${JSON.stringify(doc, null, 2)}\n`);
  await app.close();
  process.stdout.write(`OpenAPI written to ${out} (${Object.keys(doc.paths).length} paths)\n`);
}

if (require.main === module) void main();
