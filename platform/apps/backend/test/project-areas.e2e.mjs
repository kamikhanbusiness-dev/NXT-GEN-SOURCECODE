// Our work ↔ area pages: a project lists the service areas whose local page shows it. The admin saves
// the ids; the public API returns { slug, name } in the chosen order and drops hidden or unknown areas.
// Run: pnpm test:e2e  (needs DATABASE_URL = nxtgen_api role, MIGRATION_DATABASE_URL = owner)
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { api, createAdmins, deactivateAdmins, sql, startApi, stopApi, token } from './harness.mjs';

const RUN = Date.now().toString(36);
const EDITOR = '5a5a5a5a-0000-4000-8000-0000000000e7';
const PHOTO = {
  url: 'https://example.supabase.co/storage/v1/object/public/public-media/media/e2e/cover.webp',
  alt: 'Cover',
};
let editor;
let areas; // three active areas: [a, b, hidden]
const created = [];

before(async () => {
  await createAdmins([{ id: EDITOR, email: 'areas-editor@e2e.test', name: 'E2E Areas Owner', role: 'super_admin' }]);
  await startApi();
  editor = `Bearer ${await token(EDITOR)}`;
  areas = await sql(
    `select id, slug, name from service_areas where is_active and deleted_at is null order by sort_order limit 3`,
  );
  assert.equal(areas.length, 3, 'seed has at least three active areas');
  await sql(`update service_areas set is_active = false where id = $1`, [areas[2].id]);
});

after(async () => {
  if (areas?.[2]) await sql(`update service_areas set is_active = true where id = $1`, [areas[2].id]);
  if (created.length) await sql(`delete from projects where id = any($1::uuid[])`, [created]);
  await deactivateAdmins([EDITOR]);
  stopApi();
});

describe('project area pages', () => {
  it('saves area ids and serves the visible areas in the chosen order', async () => {
    const slug = `e2e-areas-${RUN}`;
    const res = await api('POST', '/admin/v1/projects', {
      auth: editor,
      body: {
        title: 'E2E area job',
        slug,
        images: [PHOTO],
        isPublished: true,
        // b before a on purpose; the hidden area and an unknown id must not reach the website
        areaIds: [areas[1].id, areas[2].id, '00000000-0000-4000-8000-00000000dead', areas[0].id],
      },
    });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const project = res.body;
    created.push(project.id);
    assert.equal(project.areaIds.length, 4);

    const pub = await api('GET', `/public/v1/projects/${slug}`);
    assert.equal(pub.status, 200);
    assert.deepEqual(pub.body.areas, [
      { slug: areas[1].slug, name: areas[1].name },
      { slug: areas[0].slug, name: areas[0].name },
    ]);

    const list = await api('GET', '/public/v1/projects');
    const listed = list.body.find((p) => p.slug === slug);
    assert.deepEqual(
      listed.areas.map((a) => a.slug),
      [areas[1].slug, areas[0].slug],
    );
  });

  it('defaults to no areas, and rejects bad ids', async () => {
    const slug = `e2e-noareas-${RUN}`;
    const res = await api('POST', '/admin/v1/projects', { auth: editor, body: { title: 'E2E no areas', slug } });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    created.push(res.body.id);
    assert.deepEqual(res.body.areaIds, []);

    const bad = await api('PATCH', `/admin/v1/projects/${res.body.id}`, {
      auth: editor,
      body: { version: res.body.version, areaIds: ['not-a-uuid'] },
    });
    assert.equal(bad.status, 400);
    const dup = await api('PATCH', `/admin/v1/projects/${res.body.id}`, {
      auth: editor,
      body: { version: res.body.version, areaIds: [areas[0].id, areas[0].id] },
    });
    assert.equal(dup.status, 400);
  });
});
