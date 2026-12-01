// Sales module, end to end against the built API + real Postgres (RLS and grants included).
// Covers: website instant quote → quotation, routing/assignment, quotation lifecycle, leads, bookings,
// notifications. Run: pnpm test:e2e  (needs DATABASE_URL = nxtgen_api role, MIGRATION_DATABASE_URL = owner)
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateEstimate, quoteEstimatorSchema } from '@nxtgen/shared-types';
import { api, createAdmins, deactivateAdmins, sql, startApi, stopApi, token } from './harness.mjs';

const RUN = Date.now().toString(36);
const OWNER = '5a5a5a5a-0000-4000-8000-0000000000a1';
const VIEWER = '5a5a5a5a-0000-4000-8000-0000000000a2';
const ED1 = '5a5a5a5a-0000-4000-8000-0000000000a3';
const ED2 = '5a5a5a5a-0000-4000-8000-0000000000a4';
let owner, viewer, ed1;
let originalEstimator; // restored after the run so the local site is left as it was

const uniq = (p) => `${p}.${RUN}.${Math.random().toString(36).slice(2, 7)}`;
const phoneSeq = (() => {
  let n = Math.floor(Math.random() * 400000) + 100000;
  return () => `07123 ${String(n++).padStart(6, '0')}`;
})();

function quoteBody(patch = {}) {
  return {
    propertyType: 'domestic',
    building: 'semi',
    size: 'medium',
    unit: 'm',
    rooms: [
      {
        name: 'Main bedroom',
        type: 'bedroom',
        length: 4,
        width: 3.5,
        ceilingHeight: 2.4,
        insulation: 'average',
        sun: 'medium',
        occupants: 2,
      },
    ],
    options: {
      unitType: 'wallSplit',
      installType: 'new',
      pipework: 'upTo5',
      outdoorMounting: 'wallLow',
      floorLevel: 'ground',
      electrics: 'existing',
      addOns: [],
    },
    contact: {
      firstName: 'E2E',
      lastName: 'Sales',
      email: `${uniq('e2e.sales')}@example.com`,
      phone: phoneSeq(),
      postcode: 'NG1 5FS',
      callbackTime: 'morning',
      notes: '',
      consent: true,
    },
    ...patch,
  };
}

async function estimator() {
  const r = await api('GET', '/admin/v1/quote-estimator', { auth: owner });
  assert.equal(r.status, 200);
  return { ...r.body, data: quoteEstimatorSchema.parse(r.body.data) };
}
async function saveEstimator(mutate) {
  const cur = await estimator();
  const data = structuredClone(cur.data);
  mutate(data);
  const r = await api('PUT', '/admin/v1/quote-estimator', { auth: owner, body: { version: cur.version, data } });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body;
}
async function submitWebsiteQuote(patch) {
  const r = await api('POST', '/public/v1/quote-requests', { body: quoteBody(patch) });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const q = (await api('GET', `/admin/v1/quotations?q=${r.body.reference}`, { auth: owner })).body.items[0];
  return { receipt: r.body, q };
}
const detail = async (id) => (await api('GET', `/admin/v1/quotations/${id}`, { auth: owner })).body;

before(async () => {
  await createAdmins([
    { id: OWNER, email: 'sales-owner@e2e.test', name: 'E2E Sales Owner', role: 'super_admin' },
    { id: VIEWER, email: 'sales-viewer@e2e.test', name: 'E2E Sales Viewer', role: 'viewer' },
    { id: ED1, email: 'sales-ed1@e2e.test', name: 'E2E Editor One', role: 'editor' },
    { id: ED2, email: 'sales-ed2@e2e.test', name: 'E2E Editor Two', role: 'editor' },
  ]);
  await startApi();
  owner = `Bearer ${await token(OWNER)}`;
  viewer = `Bearer ${await token(VIEWER)}`;
  ed1 = `Bearer ${await token(ED1)}`;
  originalEstimator = (await api('GET', '/admin/v1/quote-estimator', { auth: owner })).body.data;
  // Known starting point: routing off.
  await saveEstimator((d) => (d.routing = { mode: 'unassigned', personId: null }));
});

after(async () => {
  try {
    const cur = await api('GET', '/admin/v1/quote-estimator', { auth: owner });
    await api('PUT', '/admin/v1/quote-estimator', {
      auth: owner,
      body: { version: cur.body.version, data: quoteEstimatorSchema.parse(originalEstimator) },
    });
  } finally {
    // Test admins leave the rotation so real staff aren't skipped by leftovers.
    await deactivateAdmins([OWNER, VIEWER, ED1, ED2]);
    stopApi();
  }
});

// ============================================================ website instant quote
describe('website instant quote → quotation', () => {
  it('creates a priced quotation (channel website_quote) with the server-side estimate, a linked lead and one notification', async () => {
    const before = (await api('GET', '/admin/v1/notifications?limit=1', { auth: owner })).body.items[0]?.id ?? '0';
    const who = `Notif${RUN}`;
    const body = quoteBody({
      options: { ...quoteBody().options, addOns: ['wifi'] },
      contact: { ...quoteBody().contact, firstName: who },
    });
    const r = await api('POST', '/public/v1/quote-requests', { body });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.match(r.body.reference, /^Q-\d{4}-\d{6}$/);

    const cfg = (await estimator()).data;
    const expected = calculateEstimate(cfg, {
      propertyType: body.propertyType,
      unit: body.unit,
      rooms: body.rooms,
      ...body.options,
    });
    assert.deepEqual(
      [r.body.estimate.min, r.body.estimate.max],
      [...expected.installRange],
      'receipt shows the server price',
    );

    const list = await api('GET', `/admin/v1/quotations?q=${r.body.reference}&channel=website_quote`, { auth: owner });
    assert.equal(list.body.items.length, 1, 'found by channel filter');
    const d = await detail(list.body.items[0].id);
    assert.equal(d.channel, 'website_quote');
    assert.equal(d.status, 'new');
    assert.equal(d.postcode, 'NG1 5FS');
    assert.equal(d.totalMinor, expected.installRange[0] * 100);
    assert.equal(
      d.items.reduce((n, i) => n + i.lineTotalMinor, 0),
      d.totalMinor,
      'line items add up to the total',
    );
    assert.equal(d.answers.estimate.installMax, expected.installRange[1]);
    assert.equal(d.answers.property.building, 'Semi-detached', 'stores the label the visitor saw');
    assert.ok(d.items.some((i) => i.description === 'Wi-Fi smart control'));
    assert.ok(d.leadId, 'linked to a lead');

    const lead = (await api('GET', `/admin/v1/leads/${d.leadId}`, { auth: owner })).body;
    assert.equal(lead.source, 'quote_form');

    const notes = (await api('GET', '/admin/v1/notifications?limit=10', { auth: owner })).body.items.filter(
      (n) => Number(n.id) > Number(before),
    );
    const mine = notes.filter((n) => n.title.includes(r.body.reference) || n.title.includes(who));
    assert.equal(mine.length, 1, `exactly one notification, got ${JSON.stringify(mine.map((n) => n.title))}`);
    assert.equal(mine[0].kind, 'quote_request');
    assert.match(mine[0].body, /^Estimate £/);
    assert.equal(mine[0].link, `/quotations/${d.id}`);
  });

  it('ignores a price sent by the browser (always recalculated)', async () => {
    const { receipt, q } = await submitWebsiteQuote({
      estimate: { min: 1, max: 2 },
      totalMinor: 100,
      subtotalMinor: 100,
    });
    assert.ok(receipt.estimate.min >= 1600, 'minimum install price still applies');
    assert.equal(q.totalMinor, receipt.estimate.min * 100);
  });

  it('a commercial request uses the commercial service and factor', async () => {
    const dom = await submitWebsiteQuote();
    const com = await submitWebsiteQuote({ propertyType: 'commercial', building: 'office', size: 'small' });
    const d = await detail(com.q.id);
    assert.equal(d.answers.property.type, 'commercial');
    assert.ok(com.receipt.estimate.max >= dom.receipt.estimate.max, 'commercial factor is not cheaper');
  });

  it('validates against the configured form and names each field', async () => {
    const bad = quoteBody({
      building: 'castle',
      rooms: [{ ...quoteBody().rooms[0], length: 500 }],
      contact: { ...quoteBody().contact, phone: '12345', postcode: 'nope', email: 'x', consent: false },
    });
    const r = await api('POST', '/public/v1/quote-requests', { body: bad });
    assert.equal(r.status, 400);
    const f = r.body.error.details.fields;
    for (const k of [
      'building',
      'rooms.0.length',
      'contact.phone',
      'contact.postcode',
      'contact.email',
      'contact.consent',
    ])
      assert.ok(f[k], `${k} flagged`);
  });

  it('rejects unknown options, missing rooms and too many rooms', async () => {
    const opt = await api('POST', '/public/v1/quote-requests', {
      body: quoteBody({ options: { ...quoteBody().options, unitType: 'free-unit' } }),
    });
    assert.equal(opt.status, 400);
    assert.ok(opt.body.error.details.fields['options.unitType']);
    const none = await api('POST', '/public/v1/quote-requests', { body: quoteBody({ rooms: [] }) });
    assert.equal(none.status, 400);
    const many = await api('POST', '/public/v1/quote-requests', {
      body: quoteBody({ rooms: Array.from({ length: 30 }, () => quoteBody().rooms[0]) }),
    });
    assert.equal(many.status, 400);
    assert.match(many.body.error.details.fields.rooms[0], /up to \d+ rooms/);
  });

  it('follows the admin settings: hidden/optional fields and room limits are enforced live', async () => {
    await saveEstimator((d) => {
      d.form.contact.lastName = 'hidden';
      d.form.contact.postcode = 'optional';
      d.form.contact.callbackTime = 'hidden';
      d.form.maxRooms = 1;
    });
    try {
      const c = quoteBody().contact;
      const ok = await api('POST', '/public/v1/quote-requests', {
        body: quoteBody({ contact: { firstName: 'E2E', email: c.email, phone: c.phone, consent: true } }),
      });
      assert.equal(ok.status, 201, JSON.stringify(ok.body));
      const two = await api('POST', '/public/v1/quote-requests', {
        body: quoteBody({ rooms: [quoteBody().rooms[0], quoteBody().rooms[0]] }),
      });
      assert.equal(two.status, 400);
    } finally {
      await saveEstimator((d) => {
        d.form.contact.lastName = 'required';
        d.form.contact.postcode = 'required';
        d.form.contact.callbackTime = 'required';
        d.form.maxRooms = 12;
      });
    }
    const strict = await api('POST', '/public/v1/quote-requests', {
      body: quoteBody({ contact: { ...quoteBody().contact, lastName: '' } }),
    });
    assert.equal(strict.status, 400);
    assert.ok(strict.body.error.details.fields['contact.lastName']);
  });

  it('drops bots silently (honeypot) without creating a quotation', async () => {
    const body = quoteBody({ website: 'http://spam.example' });
    const r = await api('POST', '/public/v1/quote-requests', { body });
    assert.equal(r.status, 201);
    assert.equal(r.body.reference, 'Q-RECEIVED');
    const found = await api('GET', `/admin/v1/quotations?q=${encodeURIComponent(body.contact.email)}`, { auth: owner });
    assert.equal(found.body.items.length, 0);
  });

  it('limits one visitor to 5 submissions per 10 minutes', async () => {
    const ip = { 'x-forwarded-for': '10.250.250.250' };
    const statuses = [];
    for (let i = 0; i < 6; i++)
      statuses.push(
        (
          await api('POST', '/public/v1/quote-requests', {
            body: quoteBody({ contact: { ...quoteBody().contact, consent: false } }),
            headers: ip,
          })
        ).status,
      );
    assert.deepEqual(statuses.slice(0, 5), [400, 400, 400, 400, 400]);
    assert.equal(statuses[5], 429);
  });

  it('the public estimator never exposes the routing rule', async () => {
    const r = await api('GET', '/public/v1/quote-estimator');
    assert.equal(r.status, 200);
    assert.equal(r.body.data.routing, undefined);
    assert.ok(r.body.data.form.steps.property.title);
  });
});

// ============================================================ routing & assignment
describe('routing: who gets new website quotes', () => {
  it('a named person receives every request', async () => {
    await saveEstimator((d) => (d.routing = { mode: 'person', personId: ED1 }));
    const a = await submitWebsiteQuote();
    const b = await submitWebsiteQuote();
    assert.equal(a.q.assignedTo, ED1);
    assert.equal(b.q.assignedTo, ED1);
    const events = await sql(`select payload from outbox_events where topic='quotation.assigned' and aggregate_id=$1`, [
      a.q.id,
    ]);
    assert.equal(events.length, 1, 'assignee is emailed');
    assert.equal(events[0].payload.assigneeId, ED1);
  });

  it('rotation shares requests fairly across the team', async () => {
    await saveEstimator((d) => (d.routing = { mode: 'round_robin', personId: null }));
    const team = await sql(
      `select count(*)::int n from admin_users where is_active and deleted_at is null and role_key in ('editor','admin','super_admin')`,
    );
    const n = Math.min(team[0].n, 4);
    const got = [];
    for (let i = 0; i < n; i++) got.push((await submitWebsiteQuote()).q.assignedTo);
    assert.ok(got.every(Boolean), 'everyone gets assigned');
    assert.equal(new Set(got).size, n, `each of ${n} requests goes to a different person: ${got.join(', ')}`);
  });

  it('a deactivated person is never assigned; unassigned mode leaves requests open', async () => {
    await saveEstimator((d) => (d.routing = { mode: 'person', personId: ED2 }));
    await sql(`update admin_users set is_active=false where id=$1`, [ED2]);
    const a = await submitWebsiteQuote();
    assert.equal(a.q.assignedTo, null);
    await sql(`update admin_users set is_active=true where id=$1`, [ED2]);
    await saveEstimator((d) => (d.routing = { mode: 'unassigned', personId: null }));
    assert.equal((await submitWebsiteQuote()).q.assignedTo, null);
  });

  it('settings validation: a person is required for “person” routing', async () => {
    const cur = await estimator();
    const r = await api('PUT', '/admin/v1/quote-estimator', {
      auth: owner,
      body: { version: cur.version, data: { ...cur.data, routing: { mode: 'person', personId: null } } },
    });
    assert.equal(r.status, 400);
  });

  it('only admins can change the estimator; viewers can read it', async () => {
    assert.equal((await api('GET', '/admin/v1/quote-estimator', { auth: viewer })).status, 200);
    const cur = await estimator();
    assert.equal(
      (await api('PUT', '/admin/v1/quote-estimator', { auth: ed1, body: { version: cur.version, data: cur.data } }))
        .status,
      403,
    );
  });
});

// ============================================================ quotation lifecycle
describe('quotation workflow', () => {
  it('moves through the allowed states and blocks the rest', async () => {
    const { q } = await submitWebsiteQuote();
    let v = q.version;
    const move = (status, extra = {}) =>
      api('POST', `/admin/v1/quotations/${q.id}/status`, { auth: owner, body: { status, version: v, ...extra } });

    assert.equal((await move('accepted')).body.error.code, 'INVALID_TRANSITION', 'new → accepted is not allowed');
    let r = await move('in_review');
    assert.equal(r.status, 200, JSON.stringify(r.body));
    v = r.body.version;
    const validUntil = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    r = await move('quoted', { validUntil });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.ok(r.body.quotedAt);
    v = r.body.version;
    r = await move('accepted');
    assert.equal(r.status, 200);
    assert.ok(r.body.decidedAt);
    v = r.body.version;
    assert.equal((await move('in_review')).body.error.code, 'INVALID_TRANSITION', 'accepted is final');
  });

  it('stale versions are rejected (two people editing at once)', async () => {
    const { q } = await submitWebsiteQuote();
    assert.equal(
      (
        await api('POST', `/admin/v1/quotations/${q.id}/status`, {
          auth: owner,
          body: { status: 'in_review', version: q.version },
        })
      ).status,
      200,
    );
    const stale = await api('POST', `/admin/v1/quotations/${q.id}/status`, {
      auth: owner,
      body: { status: 'rejected', version: q.version },
    });
    assert.equal(stale.status, 409);
    assert.equal(stale.body.error.code, 'VERSION_CONFLICT');
  });

  it('assign, re-assign and unassign; notes appear on the timeline', async () => {
    const { q } = await submitWebsiteQuote();
    let r = await api('PATCH', `/admin/v1/quotations/${q.id}/assignee`, {
      auth: owner,
      body: { assignedTo: ED1, version: q.version },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.assignedTo, ED1);
    r = await api('PATCH', `/admin/v1/quotations/${q.id}/assignee`, {
      auth: owner,
      body: { assignedTo: null, version: r.body.version },
    });
    assert.equal(r.body.assignedTo, null);
    const note = await api('POST', `/admin/v1/quotations/${q.id}/notes`, {
      auth: ed1,
      body: { body: 'Called, survey booked for Tuesday', kind: 'call' },
    });
    assert.ok([200, 201].includes(note.status), JSON.stringify(note.body));
    const d = await detail(q.id);
    const timeline = JSON.stringify(d.activity ?? d.notes ?? d);
    assert.match(timeline, /survey booked for Tuesday/);
    assert.match(timeline, /Website quote £/, 'system note from the website');
  });

  it('viewers can read but not change quotations', async () => {
    const { q } = await submitWebsiteQuote();
    assert.equal((await api('GET', `/admin/v1/quotations/${q.id}`, { auth: viewer })).status, 200);
    const r = await api('POST', `/admin/v1/quotations/${q.id}/status`, {
      auth: viewer,
      body: { status: 'in_review', version: q.version },
    });
    assert.equal(r.status, 403);
    assert.equal(
      (
        await api('PATCH', `/admin/v1/quotations/${q.id}/assignee`, {
          auth: viewer,
          body: { assignedTo: ED1, version: q.version },
        })
      ).status,
      403,
    );
  });

  it('website quotes cannot be re-priced from catalogue tiers', async () => {
    const { q } = await submitWebsiteQuote();
    const r = await api('POST', `/admin/v1/quotations/${q.id}/reprice`, { auth: owner, body: { version: q.version } });
    assert.equal(r.status, 400);
    assert.match(r.body.error.message, /quote estimator/);
  });

  it('PDF, CSV export, status counts, channel filter and bulk update', async () => {
    const { q } = await submitWebsiteQuote();
    const pdf = await api('GET', `/admin/v1/quotations/${q.id}/pdf`, { auth: owner });
    assert.equal(pdf.status, 200);
    assert.match(pdf.type, /pdf/);
    const csv = await api('GET', `/admin/v1/quotations/export.csv?q=${q.reference}`, { auth: owner });
    assert.equal(csv.status, 200);
    assert.match(await csv.res.text(), new RegExp(q.reference));
    const counts = await api('GET', '/admin/v1/quotations/status-counts', { auth: owner });
    assert.equal(counts.status, 200);
    const other = await api('GET', `/admin/v1/quotations?q=${q.reference}&channel=quote_form`, { auth: owner });
    assert.equal(other.body.items.length, 0, 'channel filter excludes it');
    const bulk = await api('POST', '/admin/v1/quotations/bulk/status', {
      auth: owner,
      body: { ids: [q.id], status: 'in_review' },
    });
    assert.deepEqual(bulk.body.succeeded, [q.id]);
  });

  it('admins can delete; editors cannot', async () => {
    const { q } = await submitWebsiteQuote();
    assert.equal(
      (await api('DELETE', `/admin/v1/quotations/${q.id}`, { auth: ed1, body: { version: q.version } })).status,
      403,
    );
    const r = await api('DELETE', `/admin/v1/quotations/${q.id}`, { auth: owner, body: { version: q.version } });
    assert.ok([200, 204].includes(r.status), JSON.stringify(r.body));
    assert.equal((await api('GET', `/admin/v1/quotations?q=${q.reference}`, { auth: owner })).body.items.length, 0);
  });
});

// ============================================================ leads
describe('leads', () => {
  it('a call-back from the website chat becomes a new lead; a repeat call-back attaches to it', async () => {
    const phone = phoneSeq();
    const first = await api('POST', '/public/v1/leads', {
      body: { kind: 'callback', fullName: 'E2E Callback', phone, message: 'Callback requested from the website chat' },
    });
    assert.equal(first.status, 201, JSON.stringify(first.body));
    await api('POST', '/public/v1/leads', {
      body: { kind: 'callback', fullName: 'E2E Callback', phone, message: 'Callback requested again' },
    });
    const list = await api('GET', `/admin/v1/leads?q=${encodeURIComponent(phone)}&source=callback`, { auth: owner });
    assert.equal(list.body.items.length, 1, 'deduplicated on phone');
    assert.equal(list.body.items[0].status, 'new');
    assert.equal(list.body.items[0].submissionCount, 2);
    const notif = await sql(`select count(*)::int n from admin_notifications where kind='callback' and body=$1`, [
      phone,
    ]);
    assert.ok(notif[0].n >= 1, 'call-back raised a notification');
  });

  it('manual leads need an email or a valid phone', async () => {
    assert.equal((await api('POST', '/admin/v1/leads', { auth: owner, body: { fullName: 'E2E Nobody' } })).status, 400);
    const bad = await api('POST', '/admin/v1/leads', { auth: owner, body: { fullName: 'E2E Bad', phone: '12345' } });
    assert.equal(bad.status, 400);
    const ok = await api('POST', '/admin/v1/leads', {
      auth: owner,
      body: { fullName: 'E2E Manual', phone: phoneSeq(), source: 'phone' },
    });
    assert.ok([200, 201].includes(ok.status), JSON.stringify(ok.body));
  });

  it('pipeline: contacted → lost needs a reason; assignment and notes work', async () => {
    const created = await api('POST', '/admin/v1/leads', {
      auth: owner,
      body: { fullName: 'E2E Pipeline', email: `${uniq('lead')}@example.com`, source: 'referral' },
    });
    const id = created.body.id;
    let lead = (await api('GET', `/admin/v1/leads/${id}`, { auth: owner })).body;
    let r = await api('PATCH', `/admin/v1/leads/${id}`, {
      auth: owner,
      body: { version: lead.version, status: 'contacted', assignedTo: ED1, score: 70 },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(
      r.body.assignedTo ?? (await api('GET', `/admin/v1/leads/${id}`, { auth: owner })).body.assignedTo,
      ED1,
    );
    lead = (await api('GET', `/admin/v1/leads/${id}`, { auth: owner })).body;
    r = await api('PATCH', `/admin/v1/leads/${id}`, { auth: owner, body: { version: lead.version, status: 'lost' } });
    assert.equal(r.status, 400, 'lost without a reason');
    assert.ok(r.body.error.details.fields.lostReason);
    r = await api('PATCH', `/admin/v1/leads/${id}`, {
      auth: owner,
      body: { version: lead.version, status: 'lost', lostReason: 'Went with a cheaper quote' },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const note = await api('POST', `/admin/v1/leads/${id}/notes`, { auth: owner, body: { body: 'Left voicemail' } });
    assert.ok([200, 201].includes(note.status));
    assert.equal(
      (await api('PATCH', `/admin/v1/leads/${id}`, { auth: viewer, body: { version: 99, status: 'won' } })).status,
      403,
    );
  });
});

// ============================================================ bookings
describe('bookings (survey / service appointments)', () => {
  it('admin opens slots; customers book, cannot double-book, can reschedule and cancel; staff can confirm and complete', async () => {
    const day = (d) => new Date(Date.now() + d * 86_400_000).toISOString().slice(0, 10);
    const gen = await api('POST', '/admin/v1/slots/generate', {
      auth: owner,
      body: {
        fromDate: day(20),
        toDate: day(26),
        weekdays: [1, 2, 3, 4, 5],
        times: ['09:00', '13:00'],
        durationMinutes: 120,
        resourceKey: `e2e-${RUN}`,
      },
    });
    assert.ok([200, 201].includes(gen.status), JSON.stringify(gen.body));
    const from = new Date(Date.now() + 19 * 86_400_000).toISOString();
    const to = new Date(Date.now() + 27 * 86_400_000).toISOString();
    const slots = (await api('GET', `/public/v1/availability?service=servicing&from=${from}&to=${to}`)).body;
    assert.ok(slots.length >= 2, 'slots are offered');

    const booking = {
      slotId: slots[0].id,
      service: 'servicing',
      customerName: 'E2E Booking',
      email: `${uniq('b')}@example.com`,
      phone: phoneSeq(),
      postcode: 'NG1 5FS',
    };
    const b = await api('POST', '/public/v1/bookings', { body: booking });
    assert.equal(b.status, 201, JSON.stringify(b.body));
    const dup = await api('POST', '/public/v1/bookings', { body: { ...booking, email: `${uniq('b2')}@example.com` } });
    assert.equal(dup.body.error.code, 'SLOT_UNAVAILABLE');

    const moved = await api('POST', `/public/v1/bookings/${b.body.reference}/reschedule`, {
      body: { token: b.body.manageToken, slotId: slots[1].id },
    });
    assert.equal(moved.status, 200, JSON.stringify(moved.body));

    // Rescheduling moves the same appointment to the new slot and releases the old one.
    const byRef = async (ref) => {
      const [row] = await sql(`select id from appointments where reference = $1`, [ref]);
      return (await api('GET', `/admin/v1/appointments/${row.id}`, { auth: owner })).body;
    };
    const appt = await byRef(b.body.reference);
    assert.equal(appt.slotId, slots[1].id, 'now on the new slot');
    assert.equal(appt.status, 'confirmed', 'website bookings start confirmed');
    const original = { id: appt.id };

    // Staff can't complete a visit that hasn't happened yet.
    let r = await api('POST', `/admin/v1/appointments/${appt.id}/status`, {
      auth: owner,
      body: { status: 'completed', version: appt.version },
    });
    assert.equal(r.body.error.code, 'INVALID_TRANSITION');
    assert.match(r.body.error.message, /after it starts/);
    // Once it has happened: confirmed → completed, and completed is final.
    await sql(
      `update appointments set starts_at = now() - interval '3 hours', ends_at = now() - interval '1 hour' where id = $1`,
      [appt.id],
    );
    const past = await byRef(b.body.reference);
    r = await api('POST', `/admin/v1/appointments/${appt.id}/status`, {
      auth: owner,
      body: { status: 'completed', version: past.version },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    r = await api('POST', `/admin/v1/appointments/${appt.id}/status`, {
      auth: owner,
      body: { status: 'no_show', version: r.body.version },
    });
    assert.equal(r.body.error.code, 'INVALID_TRANSITION');

    // Staff cancel a second booking (with a reason) and the slot frees up again.
    const second = await api('POST', '/public/v1/bookings', {
      body: { ...booking, slotId: slots[0].id, email: `${uniq('b3')}@example.com`, phone: phoneSeq() },
    });
    assert.equal(second.status, 201, 'the original slot was released by the reschedule');
    const appt2 = await byRef(second.body.reference);
    r = await api('POST', `/admin/v1/appointments/${appt2.id}/cancel`, {
      auth: owner,
      body: { version: appt2.version, reason: 'Customer asked by phone' },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(
      (
        await api('POST', `/admin/v1/appointments/${appt2.id}/cancel`, {
          auth: viewer,
          body: { version: r.body.version, reason: 'x' },
        })
      ).status,
      403,
    );

    const kinds = await sql(
      `select kind from admin_notifications n join outbox_events e on e.id = n.source_event_id where e.aggregate_id = any($1) order by n.id`,
      [[original.id, appt.id, appt2.id]],
    );
    const k = kinds.map((x) => x.kind);
    for (const want of ['booking', 'booking_moved', 'booking_cancelled'])
      assert.ok(k.includes(want), `${want} notification (got ${k.join(', ')})`);
  });
});

// ============================================================ notifications
describe('notifications', () => {
  it('unread count is per person and clears when marked seen', async () => {
    await api('POST', '/admin/v1/notifications/seen', { auth: owner });
    assert.equal((await api('GET', '/admin/v1/notifications', { auth: owner })).body.unread, 0);
    await submitWebsiteQuote();
    const mine = (await api('GET', '/admin/v1/notifications', { auth: owner })).body;
    assert.ok(mine.unread >= 1);
    assert.equal(mine.items[0].unread, true);
    await api('POST', '/admin/v1/notifications/seen', { auth: ed1 });
    assert.ok(
      (await api('GET', '/admin/v1/notifications', { auth: owner })).body.unread >= 1,
      "someone else's read state doesn't clear mine",
    );
    await api('POST', '/admin/v1/notifications/seen', { auth: owner });
    assert.equal((await api('GET', '/admin/v1/notifications', { auth: owner })).body.unread, 0);
  });

  it('requires sign-in', async () => {
    assert.equal((await api('GET', '/admin/v1/notifications')).status, 401);
  });
});
