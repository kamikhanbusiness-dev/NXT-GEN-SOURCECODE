// Noindex towns: their page still works and the areas list flags them, but the header/footer nav
// (layout) and the sitemap leave them out, so the site never advertises coverage that isn't confirmed.
// Run: pnpm test:e2e  (needs DATABASE_URL = nxtgen_api role, MIGRATION_DATABASE_URL = owner)
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { api, sql, startApi, stopApi } from './harness.mjs';

let area; // an active town, temporarily set to noindex
let originalSeo;

before(async () => {
  [area] = await sql(
    `select id, slug, seo from service_areas where is_active and deleted_at is null and kind <> 'region'
       and not coalesce((seo->>'noindex')::boolean, false) order by sort_order limit 1`,
  );
  assert.ok(area, 'seed has an indexable town');
  originalSeo = area.seo;
  await sql(`update service_areas set seo = seo || '{"noindex": true}'::jsonb where id = $1`, [area.id]);
  await startApi();
});

after(async () => {
  if (area) await sql(`update service_areas set seo = $2::jsonb where id = $1`, [area.id, JSON.stringify(originalSeo)]);
  stopApi();
});

describe('noindex towns in navigation', () => {
  it('flags them in the areas list and still serves their page', async () => {
    const list = await api('GET', '/public/v1/areas');
    assert.equal(list.status, 200);
    const row = list.body.find((a) => a.slug === area.slug);
    assert.equal(row?.noindex, true);
    assert.ok(
      list.body.some((a) => a.noindex === false),
      'other towns stay indexable',
    );
    assert.equal((await api('GET', `/public/v1/areas/${area.slug}`)).status, 200);
  });

  it('leaves them out of the layout nav, service pages and the sitemap', async () => {
    const layout = await api('GET', '/public/v1/layout');
    assert.equal(layout.status, 200);
    assert.ok(layout.body.nav.areas.length > 0);
    assert.ok(!layout.body.nav.areas.some((a) => a.slug === area.slug));
    const services = (await api('GET', '/public/v1/services')).body;
    assert.ok(services.length > 0);
    for (const s of services) {
      const detail = await api('GET', `/public/v1/services/${s.slug}`);
      assert.equal(detail.status, 200);
      assert.ok(!detail.body.areas.some((a) => a.slug === area.slug), `${s.slug} still lists ${area.slug}`);
    }
    const sitemap = await api('GET', '/public/v1/sitemap');
    assert.ok(!sitemap.body.some((e) => e.path === `/areas/${area.slug}`));
  });
});
