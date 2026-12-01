// Copies the self-contained API client into nxt-gen (which deploys on its own, outside the workspace).
// `--check` exits 1 if the vendored copy is stale (used in CI).
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'apps/landing-page-contract/standalone');
const dest = join(root, '../nxt-gen/src/lib/nxtgen-api');
const check = process.argv.includes('--check');
let stale = false;
mkdirSync(dest, { recursive: true });
for (const file of ['nxtgen-api.js', 'nxtgen-api.d.ts']) {
  const next = readFileSync(join(src, file), 'utf8');
  const target = join(dest, file);
  const current = existsSync(target) ? readFileSync(target, 'utf8') : '';
  if (current === next) continue;
  stale = true;
  if (!check) writeFileSync(target, next);
  console.log(`${check ? 'STALE' : 'updated'}: nxt-gen/src/lib/nxtgen-api/${file}`);
}
if (check && stale) {
  console.error('Vendored API client is out of date. Run: pnpm contract:sync');
  process.exit(1);
}
if (!stale) console.log('nxt-gen API client is up to date');
