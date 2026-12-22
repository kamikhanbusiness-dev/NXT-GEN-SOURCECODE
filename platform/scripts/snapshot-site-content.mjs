// Saves the live public content (everything the website reads) to apps/website/src/content/cms-snapshot.json.
// The website renders this snapshot when NXTGEN_API_URL is unset or the API is unreachable, through
// the SAME components as live data, so the fallback can never drift from the real site.
//
//   API_URL=http://localhost:4000 node scripts/snapshot-site-content.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = (process.env.API_URL ?? 'http://localhost:4000').replace(/\/$/, '');
const OUT = join(dirname(fileURLToPath(import.meta.url)), '../apps/website/src/content/cms-snapshot.json');

async function get(path) {
  const res = await fetch(`${API}/public/v1${path}`);
  if (!res.ok) throw new Error(`GET ${path} → ${res.status}`);
  return res.json();
}

const [
  layout,
  services,
  areas,
  testimonials,
  faqs,
  statistics,
  reviewSummary,
  sitemap,
  posts,
  quoteEstimator,
  projects,
] = await Promise.all([
  get('/layout'),
  get('/services'),
  get('/areas'),
  get('/testimonials'),
  get('/faqs'),
  get('/statistics'),
  get('/reviews/summary'),
  get('/sitemap'),
  get('/posts?pageSize=48'),
  get('/quote-estimator'),
  get('/projects'),
]);

const pageSlugs = sitemap
  .map((e) => e.path)
  .filter((p) => p === '/' || /^\/[a-z0-9-]+$/.test(p))
  .map((p) => (p === '/' ? 'home' : p.slice(1)));
// Pages hidden from the sitemap (noindex) still need a fallback: always include the built-in ones.
for (const s of ['home', 'services', 'areas', 'about', 'contact', 'blog', 'get-a-quote'])
  if (!pageSlugs.includes(s)) pageSlugs.push(s);

const pages = Object.fromEntries(
  await Promise.all(pageSlugs.map(async (slug) => [slug, await get(`/pages/${slug}`).catch(() => null)])),
);
const serviceDetails = Object.fromEntries(
  await Promise.all(services.map(async (s) => [s.slug, await get(`/services/${s.slug}`)])),
);
const areaDetails = Object.fromEntries(
  await Promise.all(areas.filter((a) => a.kind !== 'region').map(async (a) => [a.slug, await get(`/areas/${a.slug}`)])),
);
const postDetails = Object.fromEntries(
  await Promise.all(posts.items.map(async (p) => [p.slug, await get(`/posts/${p.slug}`)])),
);
const faqsByCategory = Object.fromEntries(
  await Promise.all(faqs.categories.map(async (c) => [c.slug, await get(`/faqs?category=${c.slug}`)])),
);

const snapshot = {
  savedAt: new Date().toISOString(),
  source: API,
  layout,
  pages: Object.fromEntries(Object.entries(pages).filter(([, v]) => v)),
  services,
  serviceDetails,
  areas,
  areaDetails,
  testimonials,
  faqs,
  faqsByCategory,
  statistics,
  reviewSummary,
  posts,
  postDetails,
  sitemap,
  quoteEstimator: quoteEstimator.data,
  projects,
};
writeFileSync(OUT, `${JSON.stringify(snapshot, null, 2)}\n`);
console.log(
  `snapshot → ${OUT.split('/').slice(-4).join('/')}: ${Object.keys(snapshot.pages).length} pages, ${services.length} services, ${Object.keys(areaDetails).length} areas, ${posts.items.length} posts`,
);
