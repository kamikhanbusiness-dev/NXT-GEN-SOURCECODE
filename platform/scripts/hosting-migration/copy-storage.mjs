#!/usr/bin/env node
// Copy every file in the NXTGEN storage buckets from the old Supabase project to the new one.
// Runbook: platform/docs/HOSTING-MIGRATION-RUNBOOK.md, phase 2 (rehearsal) and phase 5 (final copy).
//
//   OLD_SUPABASE_URL=https://<old-ref>.supabase.co OLD_SERVICE_KEY=… \
//   NEW_SUPABASE_URL=https://<new-ref>.supabase.co NEW_SERVICE_KEY=… \
//   node scripts/hosting-migration/copy-storage.mjs
//
// Safe to re-run: uploads overwrite (x-upsert) and files whose size already matches are skipped.
// The buckets themselves are created on the new project by migration 0006 (`supabase db push`).
// Same REST calls and headers as the API's SupabaseFileStorage adapter. No dependencies (Node ≥ 22).

const BUCKETS = ['public-media', 'quotation-uploads'];
const PAGE = 1000;

const env = (name) => {
  const v = process.env[name];
  if (!v) {
    console.error(`Set ${name}`);
    process.exit(1);
  }
  return v.replace(/\/$/, '');
};
const OLD = { url: env('OLD_SUPABASE_URL'), key: env('OLD_SERVICE_KEY') };
const NEW = { url: env('NEW_SUPABASE_URL'), key: env('NEW_SERVICE_KEY') };
if (OLD.url === NEW.url) {
  console.error('OLD_SUPABASE_URL and NEW_SUPABASE_URL are the same project.');
  process.exit(1);
}

const encode = (path) => path.split('/').map(encodeURIComponent).join('/');
const headers = (key, extra = {}) => ({ apikey: key, Authorization: `Bearer ${key}`, ...extra });

async function call(project, method, path, { json, body, extraHeaders } = {}) {
  const res = await fetch(`${project.url}/storage/v1${path}`, {
    method,
    headers: headers(project.key, json ? { 'Content-Type': 'application/json', ...extraHeaders } : extraHeaders),
    body: json ? JSON.stringify(json) : body,
    signal: AbortSignal.timeout(120_000),
  });
  return res;
}

/** Every object in a bucket, recursing into folders (Storage lists one level at a time; folders have id null). */
async function listAll(project, bucket, prefix = '') {
  const files = [];
  for (let offset = 0; ; offset += PAGE) {
    const res = await call(project, 'POST', `/object/list/${bucket}`, {
      json: { prefix, limit: PAGE, offset, sortBy: { column: 'name', order: 'asc' } },
    });
    if (res.status === 400 || res.status === 404) return files; // bucket missing or empty
    if (!res.ok) throw new Error(`list ${bucket}/${prefix}: ${res.status} ${await res.text()}`);
    const items = await res.json();
    for (const item of items) {
      const path = prefix ? `${prefix}/${item.name}` : item.name;
      if (item.id === null) files.push(...(await listAll(project, bucket, path)));
      else files.push({ path, size: item.metadata?.size ?? null, mime: item.metadata?.mimetype ?? null });
    }
    if (items.length < PAGE) return files;
  }
}

let copied = 0;
let skipped = 0;
let failed = 0;

for (const bucket of BUCKETS) {
  const [source, target] = await Promise.all([listAll(OLD, bucket), listAll(NEW, bucket)]);
  const existing = new Map(target.map((f) => [f.path, f.size]));
  console.log(`${bucket}: ${source.length} file(s) in the old project, ${target.length} already in the new one`);

  for (const file of source) {
    if (file.size !== null && existing.get(file.path) === file.size) {
      skipped++;
      continue;
    }
    try {
      const down = await call(OLD, 'GET', `/object/${bucket}/${encode(file.path)}`);
      if (!down.ok) throw new Error(`download ${down.status}`);
      const bytes = await down.arrayBuffer();
      const up = await call(NEW, 'POST', `/object/${bucket}/${encode(file.path)}`, {
        body: bytes,
        extraHeaders: {
          'Content-Type': file.mime ?? down.headers.get('content-type') ?? 'application/octet-stream',
          'x-upsert': 'true',
          'cache-control': 'max-age=31536000',
        },
      });
      if (!up.ok) throw new Error(`upload ${up.status} ${await up.text()}`);
      copied++;
      console.log(`  ✓ ${bucket}/${file.path}`);
    } catch (err) {
      failed++;
      console.error(`  ✗ ${bucket}/${file.path}: ${err.message}`);
    }
  }
}

console.log(`\nCopied ${copied}, already there ${skipped}, failed ${failed}.`);
if (failed) {
  console.error('Some files failed. Re-run the script: it only retries what is missing.');
  process.exit(1);
}
