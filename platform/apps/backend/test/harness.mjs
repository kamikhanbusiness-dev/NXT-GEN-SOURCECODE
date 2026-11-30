// Shared E2E harness: boots the BUILT API (dist/main.js) against a real Postgres as the nxtgen_api role,
// creates test admins with the owner connection, and mints HS256 tokens like Supabase Auth does.
import { spawn } from 'node:child_process';
import { SignJWT } from 'jose';
import pg from 'pg';

export const SECRET = process.env.SUPABASE_JWT_SECRET ?? 'local-dev-jwt-secret-at-least-32-characters-long';
const PORT = 4100 + Math.floor(Math.random() * 800);
export const BASE = `http://127.0.0.1:${PORT}`;
let server;

// Same issuer the API expects from Supabase Auth when SUPABASE_URL is configured.
const ISSUER = process.env.SUPABASE_JWT_ISSUER ?? (process.env.SUPABASE_URL ? `${process.env.SUPABASE_URL}/auth/v1` : undefined);

export const token = (sub) => {
  const jwt = new SignJWT({ role: 'authenticated', aud: 'authenticated', email: `${sub}@e2e.test` }).setProtectedHeader({ alg: 'HS256' });
  if (ISSUER) jwt.setIssuer(ISSUER);
  return jwt
    .setSubject(sub)
    .setIssuedAt()
    .setExpirationTime('1h')
    .sign(new TextEncoder().encode(SECRET));
};

/** Each anonymous request looks like a different visitor (the API trusts one proxy hop), so per-visitor
 *  rate limits don't trip across unrelated tests. Pass headers['x-forwarded-for'] to pin one visitor. */
const visitor = () => `10.${(Math.random() * 255) | 0}.${(Math.random() * 255) | 0}.${((Math.random() * 253) | 0) + 1}`;

export async function api(method, path, { auth, body, headers = {} } = {}) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      ...(!auth ? { 'x-forwarded-for': visitor() } : {}),
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(auth ? { authorization: auth } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const type = res.headers.get('content-type') ?? '';
  const raw = type.includes('json') ? await res.text() : null;
  return { status: res.status, headers: res.headers, body: raw ? JSON.parse(raw) : undefined, type, res };
}

/** Owner-connection queries (setup, assertions on data the API doesn't expose, cleanup). */
export async function sql(text, params = []) {
  const db = new pg.Client({ connectionString: process.env.MIGRATION_DATABASE_URL });
  await db.connect();
  try {
    return (await db.query(text, params)).rows;
  } finally {
    await db.end();
  }
}

/** users: [{ id, email, name, role }] */
export async function createAdmins(users) {
  for (const u of users) {
    await sql(`insert into auth.users(id,email) values ($1,$2) on conflict do nothing`, [u.id, u.email]);
    await sql(
      `insert into admin_users(id,email,full_name,role_key,is_active) values ($1,$2,$3,$4,true)
       on conflict (id) do update set role_key = excluded.role_key, is_active = true, deleted_at = null`,
      [u.id, u.email, u.name, u.role],
    );
  }
}

/** Test admins must never stay active (they would join the real quote rotation). */
export async function deactivateAdmins(ids) {
  await sql(`update admin_users set is_active = false where id = any($1::uuid[])`, [ids]);
}

export async function startApi() {
  // No website revalidation webhook from the test server (unset, not empty: the config rejects '').
  const { LANDING_REVALIDATE_WEBHOOK: _hook, ...inherited } = process.env;
  server = spawn(process.execPath, ['dist/main.js'], {
    env: {
      ...inherited,
      PORT: String(PORT),
      SUPABASE_JWT_SECRET: SECRET,
      IP_HASH_SALT: 'e2e-salt-0123456789',
      CORS_PUBLIC_ORIGINS: 'http://localhost:3000',
      LOG_LEVEL: 'error',
      SUBMISSION_MIN_FILL_MS: '0',
      OUTBOX_ENABLED: 'false',
      JOBS_ENABLED: 'false',
      NODE_ENV: 'test',
    },
    stdio: ['ignore', 'inherit', 'inherit'],
  });
  for (let i = 0; i < 80; i++) {
    try {
      if ((await fetch(`${BASE}/ready`)).ok) return;
    } catch {
      // not listening yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('API did not start');
}

export const stopApi = () => server?.kill();
