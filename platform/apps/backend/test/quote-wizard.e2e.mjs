// The website's instant quote wizard (admin portal → Quote estimator) end to end: it feeds Sales as New
// quotations (source website_quote), follows the admin settings live, and "Email me my estimate" makes a lead.
// Run: pnpm test:e2e  (needs DATABASE_URL = nxtgen_api role, MIGRATION_DATABASE_URL = owner)
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { calculateEstimate, quoteEstimatorSchema } from '@nxtgen/shared-types';
import { api, createAdmins, deactivateAdmins, sql, startApi, stopApi, token } from './harness.mjs';

const RUN = Date.now().toString(36);
const OWNER = '5a5a5a5a-0000-4000-8000-0000000000d1';
let owner;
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
  await createAdmins([{ id: OWNER, email: 'wizard-owner@e2e.test', name: 'E2E Wizard Owner', role: 'super_admin' }]);
  await startApi();
  owner = `Bearer ${await token(OWNER)}`;
  originalEstimator = (await api('GET', '/admin/v1/quote-estimator', { auth: owner })).body.data;
});

after(async () => {
  try {
    const cur = await api('GET', '/admin/v1/quote-estimator', { auth: owner });
    await api('PUT', '/admin/v1/quote-estimator', {
      auth: owner,
      body: { version: cur.body.version, data: quoteEstimatorSchema.parse(originalEstimator) },
    });
  } finally {
    await deactivateAdmins([OWNER]);
    stopApi();
  }
});

describe('website instant quote → Sales', () => {
  it('creates a New quotation (source website_quote) with the server-side estimate and one notification', async () => {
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

    const list = await api('GET', `/admin/v1/quotations?q=${r.body.reference}&source=website_quote`, { auth: owner });
    assert.equal(list.body.items.length, 1, 'found by source filter');
    const d = await detail(list.body.items[0].id);
    assert.equal(d.source, 'website_quote');
    assert.equal(d.status, 'new');
    assert.deepEqual(d.actions, ['schedule', 'reject', 'expire']);
    assert.equal(d.formVersionId, null);
    assert.equal(d.postcode, 'NG1 5FS');
    assert.equal(d.answers.estimate.installMax, expected.installRange[1]);
    assert.equal(d.answers.property.building, 'Semi-detached', 'stores the label the visitor saw');
    assert.ok(d.answers.estimate.lines.some((l) => l.label === 'Wi-Fi smart control'));
    assert.ok(d.activity.some((a) => a.kind === 'system' && a.body.startsWith('Website quote: £')));

    const bell = await sql(
      `select n.kind, n.title, n.body, n.link from admin_notifications n join outbox_events e on e.id = n.source_event_id where e.aggregate_id = $1`,
      [d.id],
    );
    assert.equal(bell.length, 1, 'exactly one notification');
    assert.equal(bell[0].kind, 'quotation');
    assert.match(bell[0].title, /^Website quote Q-/);
    assert.match(bell[0].body, /^Estimate £/);
    assert.equal(bell[0].link, `/quotations/${d.id}`);
  });

  it('is reviewed like any quotation: the owner schedules a visit from it', async () => {
    const { q } = await submitWebsiteQuote();
    const due = new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10);
    const r = await api('POST', `/admin/v1/quotations/${q.id}/schedule-visit`, {
      auth: owner,
      body: { version: q.version, dueDate: due, assigneeId: OWNER, addressLine: '1 Test Street' },
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal(r.body.quotation.status, 'scheduled');
    assert.equal(r.body.visit.customerName, q.customerName);
    await api('POST', `/admin/v1/visits/${r.body.visit.id}/complete`, {
      auth: owner,
      body: { version: r.body.visit.version, remarks: 'e2e' },
    });
  });

  it('ignores a price sent by the browser (always recalculated)', async () => {
    const { receipt, q } = await submitWebsiteQuote({
      estimate: { min: 1, max: 2 },
      totalMinor: 100,
      subtotalMinor: 100,
    });
    assert.ok(receipt.estimate.min >= 1600, 'minimum install price still applies');
    assert.equal(q.answers.estimate.installMin, receipt.estimate.min, 'stored estimate is the server price');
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

describe('"Email me my estimate"', () => {
  it('emails the visitor the server price and creates a lead for the owner', async () => {
    const b = quoteBody();
    const email = `${uniq('e2e.est')}@example.com`;
    const r = await api('POST', '/public/v1/quote-requests/email-estimate', {
      body: {
        propertyType: b.propertyType,
        building: b.building,
        size: b.size,
        unit: b.unit,
        rooms: b.rooms,
        options: b.options,
        contact: { firstName: 'Sarah', email, consent: true },
      },
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    const leads = await api('GET', `/admin/v1/leads?q=${encodeURIComponent(email)}`, { auth: owner });
    assert.equal(leads.body.items.length, 1);
    assert.equal(leads.body.items[0].source, 'estimate_email');
    const ev = await sql(`select topic, payload from outbox_events where aggregate_id = $1 order by id`, [
      leads.body.items[0].id,
    ]);
    assert.deepEqual(
      ev.map((e) => e.topic),
      ['lead.created', 'estimate.emailed'],
    );
    assert.equal(ev[1].payload.to, email);
  });
});
