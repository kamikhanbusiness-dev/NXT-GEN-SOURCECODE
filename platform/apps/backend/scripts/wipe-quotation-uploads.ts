/**
 * Sales revamp (migration 20261203000012): removes every customer upload in the `quotation-uploads`
 * bucket. The migration wipes the quotations these files belonged to, but Supabase refuses deleting
 * storage rows in SQL, so this goes through the Storage API. The bucket itself is kept.
 *
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… pnpm sales:wipe-uploads          # dry run: counts only
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… pnpm sales:wipe-uploads --yes    # delete
 */
const BUCKET = 'quotation-uploads';
const url = process.env.SUPABASE_URL;
const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key) {
  console.error('Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}
const headers = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

/** Every object path under `prefix` (folders have no id and are walked). */
async function list(prefix = ''): Promise<string[]> {
  const out: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const res = await fetch(`${url}/storage/v1/object/list/${BUCKET}`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ prefix, limit: 1000, offset, sortBy: { column: 'name', order: 'asc' } }),
    });
    if (!res.ok) throw new Error(`list ${prefix || '/'} failed: ${res.status} ${await res.text()}`);
    const rows = (await res.json()) as { name: string; id: string | null }[];
    for (const r of rows) {
      const path = prefix ? `${prefix}/${r.name}` : r.name;
      if (r.id) out.push(path);
      else out.push(...(await list(path)));
    }
    if (rows.length < 1000) return out;
  }
}

async function main() {
  const paths = await list();
  console.log(`${paths.length} file(s) in ${BUCKET}`);
  if (!process.argv.includes('--yes')) {
    console.log('Dry run. Re-run with --yes to delete them.');
    return;
  }
  for (let i = 0; i < paths.length; i += 500) {
    const batch = paths.slice(i, i + 500);
    const res = await fetch(`${url}/storage/v1/object/${BUCKET}`, {
      method: 'DELETE',
      headers,
      body: JSON.stringify({ prefixes: batch }),
    });
    if (!res.ok) throw new Error(`delete failed: ${res.status} ${await res.text()}`);
  }
  console.log(`Deleted ${paths.length} file(s).`);
}

main().catch((e) => {
  console.error((e as Error).message);
  process.exit(1);
});
