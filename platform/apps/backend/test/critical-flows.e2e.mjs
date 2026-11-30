// Black-box E2E against the BUILT app (dist/main.js) and a real Postgres. Run: pnpm test:e2e
// Requires DATABASE_URL (nxtgen_api role) and MIGRATION_DATABASE_URL (owner, used only to create admin users).
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { api, createAdmins, deactivateAdmins, startApi, stopApi, token } from './harness.mjs';

const OWNER = '5a5a5a5a-0000-4000-8000-000000000001';
const VIEWER = '5a5a5a5a-0000-4000-8000-000000000002';
const SERVICE = '00000000-0000-4000-8000-000000000202';
let owner, viewer;

before(async () => {
  await createAdmins([
    { id: OWNER, email: 'o@e2e.test', name: 'E2E Owner', role: 'super_admin' },
    { id: VIEWER, email: 'v@e2e.test', name: 'E2E Viewer', role: 'viewer' },
  ]);
  await startApi();
  owner = `Bearer ${await token(OWNER)}`;
  viewer = `Bearer ${await token(VIEWER)}`;
});
after(async () => {
  await deactivateAdmins([OWNER, VIEWER]);
  stopApi();
});

/** Each test creates the data it needs, so tests are independent of order and of each other. */
async function submitQuote(service = 'servicing') {
  const form = await api('GET', '/public/v1/forms/quote');
  const answers = {
    full_name: 'E2E Person',
    email: `e2e.${Date.now()}.${Math.random().toString(36).slice(2, 7)}@example.com`,
    phone: '07911 123456',
    postcode: 'NG9 2AB',
    service,
    property_type: 'house',
    consent: true,
  };
  const r = await api('POST', '/public/v1/forms/quote/submissions', {
    body: { versionId: form.body.versionId, answers },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const found = await api('GET', `/admin/v1/quotations?q=${r.body.reference}`, { auth: owner });
  return found.body.items[0];
}

describe('critical flows', () => {
  it('public reads are cached by content revision (ETag → 304)', async () => {
    const first = await api('GET', '/public/v1/services');
    assert.equal(first.status, 200);
    const etag = first.headers.get('etag');
    assert.match(etag, /^W\/"r\d+-/);
    assert.equal((await api('GET', '/public/v1/services', { headers: { 'if-none-match': etag } })).status, 304);
  });

  it('quote submission is validated against the published schema and priced', async () => {
    const form = await api('GET', '/public/v1/forms/quote');
    const answers = {
      full_name: 'E2E Person',
      email: `e2e.${Date.now()}@gmail.com`,
      phone: '07911 123456',
      postcode: 'NG9 2AB',
      service: 'servicing',
      property_type: 'house',
      consent: true,
    };
    const bad = await api('POST', '/public/v1/forms/quote/submissions', {
      body: { versionId: form.body.versionId, answers: { ...answers, email: 'nope' } },
    });
    assert.equal(bad.status, 400);
    assert.ok(bad.body.error.details.fields.email);
    const ok = await api('POST', '/public/v1/forms/quote/submissions', {
      body: { versionId: form.body.versionId, answers },
    });
    assert.equal(ok.status, 201);
    assert.match(ok.body.reference, /^Q-\d{4}-\d{6}$/);
    assert.ok(ok.body.estimateMinor > 0);
  });

  it('unknown body properties are rejected (no mass assignment)', async () => {
    const r = await api('POST', '/public/v1/forms/quote/submissions', {
      body: { versionId: '00000000-0000-4000-8000-000000000601', answers: {}, status: 'accepted' },
    });
    assert.equal(r.status, 400);
  });

  it('quotation workflow as admin: transitions, outbox events under RLS, bulk with per-item results', async () => {
    const q = await submitQuote();
    assert.equal(q.status, 'new');
    const bad = await api('POST', `/admin/v1/quotations/${q.id}/status`, {
      auth: owner,
      body: { status: 'accepted', version: q.version },
    });
    assert.equal(bad.body.error.code, 'INVALID_TRANSITION');
    const r = await api('POST', `/admin/v1/quotations/${q.id}/status`, {
      auth: owner,
      body: { status: 'in_review', version: q.version },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body)); // regression: admin role must be able to write the outbox
    const bulk = await api('POST', '/admin/v1/quotations/bulk/status', {
      auth: owner,
      body: { ids: [q.id, '00000000-0000-4000-8000-999999999999'], status: 'rejected' },
    });
    assert.equal(bulk.status, 200);
    assert.deepEqual(bulk.body.succeeded, [q.id]);
    assert.equal(bulk.body.failed[0].error.code, 'NOT_FOUND');
  });

  it('admin auth + RBAC', async () => {
    assert.equal((await api('GET', '/admin/v1/services')).status, 401);
    assert.equal((await api('GET', '/admin/v1/services', { auth: viewer })).status, 200);
    const r = await api('POST', '/admin/v1/services', { auth: viewer, body: { name: 'Nope' } });
    assert.equal(r.status, 403);
    assert.equal(r.body.error.code, 'FORBIDDEN');
  });

  it('optimistic locking returns VERSION_CONFLICT', async () => {
    const svc = await api('GET', `/admin/v1/services/${SERVICE}`, { auth: owner });
    assert.equal(
      (
        await api('PATCH', `/admin/v1/services/${SERVICE}`, {
          auth: owner,
          body: { summary: 'A', version: svc.body.version },
        })
      ).status,
      200,
    );
    const stale = await api('PATCH', `/admin/v1/services/${SERVICE}`, {
      auth: owner,
      body: { summary: 'B', version: svc.body.version },
    });
    assert.equal(stale.status, 409);
    assert.equal(stale.body.error.code, 'VERSION_CONFLICT');
  });

  it('a service in use cannot be deactivated without force', async () => {
    await submitQuote('servicing'); // guarantees an open quotation for this service
    const svc = await api('GET', `/admin/v1/services/${SERVICE}`, { auth: owner });
    const r = await api('POST', `/admin/v1/services/${SERVICE}/status`, {
      auth: owner,
      body: { status: 'inactive', version: svc.body.version },
    });
    assert.equal(r.status, 409);
    assert.equal(r.body.error.code, 'SERVICE_IN_USE');
  });

  it('overlapping price periods are rejected by the database', async () => {
    const r = await api('POST', `/admin/v1/services/${SERVICE}/pricing`, {
      auth: owner,
      body: { tierCode: 'annual-service', name: 'dup', amountMinor: 1 },
    });
    assert.equal(r.status, 409);
    assert.equal(r.body.error.code, 'PRICING_PERIOD_OVERLAP');
  });

  it('form designer blocks publishing invalid definitions', async () => {
    const forms = await api('GET', '/admin/v1/forms', { auth: owner });
    const formId = forms.body[0].id;
    const field = await api('POST', `/admin/v1/forms/${formId}/fields`, {
      auth: owner,
      body: {
        key: `bad_${Date.now()}`,
        label: 'Bad',
        type: 'text',
        isPublished: true,
        conditions: { mode: 'all', rules: [{ field: 'missing', op: 'truthy' }] },
      },
    });
    assert.equal(field.status, 201);
    const form = await api('GET', `/admin/v1/forms/${formId}`, { auth: owner });
    const r = await api('POST', `/admin/v1/forms/${formId}/publish`, {
      auth: owner,
      body: { version: form.body.version },
    });
    assert.equal(r.status, 422);
    assert.equal(r.body.error.code, 'FORM_DEFINITION_INVALID');
    assert.equal((await api('DELETE', `/admin/v1/forms/fields/${field.body.id}`, { auth: owner })).status, 200);
  });

  it('a slot cannot be double-booked; customers can cancel outside the cutoff', async () => {
    const from = new Date(Date.now() + 3 * 86_400_000).toISOString();
    const to = new Date(Date.now() + 30 * 86_400_000).toISOString();
    const slots = await api('GET', `/public/v1/availability?service=servicing&from=${from}&to=${to}`);
    assert.equal(slots.status, 200);
    const booking = {
      slotId: slots.body[0].id,
      service: 'servicing',
      customerName: 'E2E',
      email: `b${Date.now()}@example.com`,
    };
    const first = await api('POST', '/public/v1/bookings', { body: booking });
    assert.equal(first.status, 201);
    const second = await api('POST', '/public/v1/bookings', { body: { ...booking, email: 'other@example.com' } });
    assert.equal(second.status, 409);
    assert.equal(second.body.error.code, 'SLOT_UNAVAILABLE');
    assert.equal(
      (
        await api('POST', `/public/v1/bookings/${first.body.reference}/cancel`, {
          body: { token: first.body.manageToken },
        })
      ).status,
      200,
    );
  });
});
