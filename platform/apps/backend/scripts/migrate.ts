/**
 * Applies supabase/migrations/*.sql in order (and optionally supabase/seed.sql) using the SAME
 * bookkeeping table as the Supabase CLI (supabase_migrations.schema_migrations), so you can switch
 * between `supabase db push` and this script freely.
 *
 *   MIGRATION_DATABASE_URL=postgres://postgres:…@host/db pnpm db:migrate            # migrations
 *   MIGRATION_DATABASE_URL=… pnpm db:migrate --seed                                 # + seed
 *   MIGRATION_DATABASE_URL=… pnpm db:seed                                           # seed only
 *
 * Must run as the schema OWNER (postgres), never as nxtgen_api.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Client } from 'pg';

const root = resolve(__dirname, '../../../supabase');
const url = process.env.MIGRATION_DATABASE_URL;
if (!url) {
  console.error('Set MIGRATION_DATABASE_URL (owner connection, not the API role).');
  process.exit(1);
}
const seedOnly = process.argv.includes('--seed-only');
const withSeed = seedOnly || process.argv.includes('--seed');

async function main() {
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(`create schema if not exists supabase_migrations;
      create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text)`);
    if (!seedOnly) {
      const applied = new Set(
        (await client.query<{ version: string }>('select version from supabase_migrations.schema_migrations')).rows.map(
          (r) => r.version,
        ),
      );
      const files = readdirSync(join(root, 'migrations'))
        .filter((f) => /^\d+_.+\.sql$/.test(f))
        .sort();
      for (const file of files) {
        const [version, ...rest] = file.replace(/\.sql$/, '').split('_');
        if (applied.has(version!)) continue;
        const sql = readFileSync(join(root, 'migrations', file), 'utf8');
        process.stdout.write(`→ ${file} … `);
        await client.query('begin');
        try {
          await client.query(sql);
          await client.query(
            'insert into supabase_migrations.schema_migrations (version, name, statements) values ($1, $2, $3)',
            [version, rest.join('_'), [sql]],
          );
          await client.query('commit');
          console.log('ok');
        } catch (e) {
          await client.query('rollback');
          console.log('FAILED');
          throw e;
        }
      }
    }
    if (withSeed) {
      for (const file of ['seed.sql', 'seed-content.sql']) {
        process.stdout.write(`→ ${file} … `);
        await client.query('begin');
        await client.query(readFileSync(join(root, file), 'utf8'));
        await client.query('commit');
        console.log('ok');
      }
    }
  } finally {
    await client.end();
  }
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
