// Black-box E2E against the BUILT app (dist/main.js) and a real Postgres. Run: pnpm test:e2e
// Requires DATABASE_URL (nxtgen_api role) and MIGRATION_DATABASE_URL (owner, used only to create admin users).
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { api, createAdmins, deactivateAdmins, startApi, stopApi, token } from './harness.mjs';

const OWNER = '5a5a5a5a-0000-4000-8000-000000000001';
const WORKER = '5a5a5a5a-0000-4000-8000-000000000002';
const SERVICE = '00000000-0000-4000-8000-000000000202';
let owner, worker;

before(async () => {
  await createAdmins([
    { id: OWNER, email: 'o@e2e.test', name: 'E2E Owner', role: 'super_admin' },
    { id: WORKER, email: 'v@e2e.test', name: 'E2E Worker', role: 'worker' },
  ]);
  await startApi();
  owner = `Bearer ${await token(OWNER)}`;
  worker = `Bearer ${await token(WORKER)}`;
});
after(async () => {
  await deactivateAdmins([OWNER, WORKER]);
  stopApi();
});

/** Fills the Address field when the published form has one (fresh databases get it from migration 0012). */
const withAddress = (form, answers) =>
  form.body.schema.fields.some((f) => f.key === 'address') ? { ...answers, address: '1 Test Street' } : answers;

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
    body: { versionId: form.body.versionId, answers: withAddress(form, answers) },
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

  it('quote submission is validated against the published schema', async () => {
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
      body: { versionId: form.body.versionId, answers: withAddress(form, answers) },
    });
    assert.equal(ok.status, 201);
    assert.match(ok.body.reference, /^Q-\d{4}-\d{6}$/);
  });

  it('unknown body properties are rejected (no mass assignment)', async () => {
    const r = await api('POST', '/public/v1/forms/quote/submissions', {
      body: { versionId: '00000000-0000-4000-8000-000000000601', answers: {}, status: 'accepted' },
    });
    assert.equal(r.status, 400);
  });

  it('quotation review as owner: one decision only, outbox events written under RLS', async () => {
    const q = await submitQuote();
    assert.equal(q.status, 'new');
    const r = await api('POST', `/admin/v1/quotations/${q.id}/reject`, {
      auth: owner,
      body: { remarks: 'Duplicate request', version: q.version },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const again = await api('POST', `/admin/v1/quotations/${q.id}/expire`, {
      auth: owner,
      body: { version: r.body.version },
    });
    assert.equal(again.body.error.code, 'INVALID_TRANSITION');
    // Regression: the owner's role must be able to write the outbox (visit.assigned) in the same transaction.
    const q2 = await submitQuote();
    const due = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const v = await api('POST', `/admin/v1/quotations/${q2.id}/schedule-visit`, {
      auth: owner,
      body: { version: q2.version, dueDate: due, assigneeId: OWNER },
    });
    assert.equal(v.status, 201, JSON.stringify(v.body));
    await api('POST', `/admin/v1/visits/${v.body.visit.id}/complete`, {
      auth: owner,
      body: { version: v.body.visit.version, remarks: 'e2e' },
    });
  });

  it('admin auth + RBAC', async () => {
    assert.equal((await api('GET', '/admin/v1/services')).status, 401);
    assert.equal((await api('GET', '/admin/v1/services', { auth: owner })).status, 200);
    assert.equal((await api('GET', '/admin/v1/services', { auth: worker })).status, 403);
    const r = await api('POST', '/admin/v1/services', { auth: worker, body: { name: 'Nope' } });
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
});
