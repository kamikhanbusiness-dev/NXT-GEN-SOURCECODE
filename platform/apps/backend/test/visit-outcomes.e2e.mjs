// Visit outcomes (won / lost / waiting) and the sales report, against the built API + real Postgres.
// Run: pnpm test:e2e  (needs DATABASE_URL = nxtgen_api role, MIGRATION_DATABASE_URL = owner)
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { api, createAdmins, deactivateAdmins, sql, startApi, stopApi, token } from './harness.mjs';

const RUN = Date.now().toString(36);
const OWNER = '5b5b5b5b-0000-4000-8000-0000000000a1';
const WORKER = '5b5b5b5b-0000-4000-8000-0000000000b1';
const ALL = [OWNER, WORKER];
let owner, worker;

const uniq = (p) => `${p}.${RUN}.${Math.random().toString(36).slice(2, 7)}`;
const phoneSeq = (() => {
  let n = Math.floor(Math.random() * 400000) + 500000;
  return () => `07123 ${String(n++).padStart(6, '0')}`;
})();
const londonToday = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/London',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
const inDays = (n) => {
  const d = new Date(`${londonToday()}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

before(async () => {
  await createAdmins([
    { id: OWNER, email: 'outcome-owner@e2e.test', name: 'E2E Outcome Owner', role: 'super_admin' },
    { id: WORKER, email: 'outcome-worker@e2e.test', name: 'E2E Outcome Worker', role: 'worker' },
  ]);
  await startApi();
  [owner, worker] = await Promise.all(ALL.map(async (id) => `Bearer ${await token(id)}`));
});
after(async () => {
  try {
    await sql(
      `update scheduled_visits set status = 'done', completion_remarks = 'e2e cleanup', completed_by = assigned_to
        where status = 'scheduled' and assigned_to = any($1::uuid[])`,
      [ALL],
    );
    await deactivateAdmins(ALL);
  } finally {
    stopApi();
  }
});

/** A website quotation, tagged with this run's channel so the report row is ours alone. */
async function quote(channel, postcode = 'ng9 2ab') {
  const form = await api('GET', '/public/v1/forms/quote');
  assert.equal(form.status, 200);
  const fields = new Set(form.body.schema.fields.map((f) => f.key));
  const r = await api('POST', '/public/v1/forms/quote/submissions', {
    body: {
      versionId: form.body.versionId,
      answers: {
        full_name: 'E2E Outcome Customer',
        email: `${uniq('e2e.o')}@example.com`,
        phone: phoneSeq(),
        postcode,
        service: 'servicing',
        property_type: 'house',
        consent: true,
        ...(fields.has('address') ? { address: '1 Test Road' } : {}),
      },
    },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const found = await api('GET', `/admin/v1/quotations?q=${r.body.reference}`, { auth: owner });
  const q = found.body.items[0];
  if (channel)
    await sql(`update quotations set attribution = jsonb_build_object('channel', $2::text) where id = $1`, [
      q.id,
      channel,
    ]);
  return (await api('GET', `/admin/v1/quotations/${q.id}`, { auth: owner })).body;
}

async function visitFor(q) {
  const r = await api('POST', `/admin/v1/quotations/${q.id}/schedule-visit`, {
    auth: owner,
    body: { version: q.version, dueDate: inDays(1), assigneeId: WORKER },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body.visit;
}

async function doneVisit(channel, postcode) {
  const v = await visitFor(await quote(channel, postcode));
  const r = await api('POST', `/admin/v1/visits/${v.id}/complete`, {
    auth: worker,
    body: { version: v.version, remarks: 'Surveyed, quote given' },
  });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  return r.body;
}

const outcome = (v, body, auth = owner) =>
  api('POST', `/admin/v1/visits/${v.id}/outcome`, { auth, body: { version: v.version, ...body } });

describe('visit outcomes', () => {
  it('can only be recorded once the visit is done', async () => {
    const v = await visitFor(await quote());
    const r = await outcome(v, { outcome: 'won', jobValuePence: 100_000 });
    assert.equal(r.status, 422, JSON.stringify(r.body));
    const detail = await api('GET', `/admin/v1/visits/${v.id}`, { auth: owner });
    assert.equal(detail.body.canRecordOutcome, false);
  });

  it('is Owner only', async () => {
    const v = await doneVisit();
    const r = await outcome(v, { outcome: 'lost', lostReason: 'price' }, worker);
    assert.equal(r.status, 403);
    const asWorker = await api('GET', `/admin/v1/visits/${v.id}`, { auth: worker });
    assert.equal(asWorker.body.canRecordOutcome, false);
    const asOwner = await api('GET', `/admin/v1/visits/${v.id}`, { auth: owner });
    assert.equal(asOwner.body.canRecordOutcome, true);
  });

  it('won needs a value and lost needs a reason', async () => {
    const v = await doneVisit();
    assert.equal((await outcome(v, { outcome: 'won' })).status, 400);
    assert.equal((await outcome(v, { outcome: 'won', jobValuePence: -1 })).status, 400);
    assert.equal((await outcome(v, { outcome: 'won', jobValuePence: 12.5 })).status, 400);
    assert.equal((await outcome(v, { outcome: 'lost' })).status, 400);
    assert.equal((await outcome(v, { outcome: 'maybe' })).status, 400);
  });

  it('records won with the price, logs it on the visit and the quotation, and can change later', async () => {
    const v = await doneVisit();
    const waiting = await outcome(v, { outcome: 'no_decision', jobValuePence: 5, lostReason: 'price' });
    assert.equal(waiting.status, 200, JSON.stringify(waiting.body));
    assert.equal(waiting.body.outcome, 'no_decision');
    assert.equal(waiting.body.jobValuePence, null, 'a value only goes with won');
    assert.equal(waiting.body.lostReason, null);

    const won = await outcome(waiting.body, { outcome: 'won', jobValuePence: 420_000, note: 'Two rooms' });
    assert.equal(won.status, 200, JSON.stringify(won.body));
    assert.equal(won.body.outcome, 'won');
    assert.equal(won.body.jobValuePence, 420_000);
    assert.equal(won.body.outcomeNote, 'Two rooms');
    assert.ok(won.body.outcomeAt);
    assert.equal(won.body.outcomeBy, OWNER);

    const detail = await api('GET', `/admin/v1/visits/${v.id}`, { auth: owner });
    assert.ok(
      detail.body.activity.some((a) => a.body === 'Won: £4,200.00 (Two rooms)'),
      JSON.stringify(detail.body.activity),
    );
    const q = await api('GET', `/admin/v1/quotations/${v.quotationId}`, { auth: owner });
    assert.ok(q.body.activity.some((a) => a.body === `Visit ${v.reference}: Won: £4,200.00 (Two rooms)`));

    // Stale version
    assert.equal((await outcome(waiting.body, { outcome: 'lost', lostReason: 'price' })).status, 409);

    const lost = await outcome(won.body, { outcome: 'lost', lostReason: 'went_elsewhere' });
    assert.equal(lost.status, 200);
    assert.equal(lost.body.jobValuePence, null);
    assert.equal(lost.body.lostReason, 'went_elsewhere');
    assert.equal(lost.body.outcomeNote, '');

    const cleared = await outcome(lost.body, { outcome: null });
    assert.equal(cleared.status, 200);
    assert.equal(cleared.body.outcome, null);
    assert.equal(cleared.body.outcomeAt, null);
  });

  it('leaves the rest of a done visit frozen', async () => {
    const v = await doneVisit();
    const r = await api('PATCH', `/admin/v1/visits/${v.id}`, { auth: owner, body: { version: v.version, brief: 'x' } });
    assert.equal(r.status, 422);
    await assert.rejects(
      sql(`update scheduled_visits set brief = 'changed', outcome = 'lost', lost_reason = 'price' where id = $1`, [
        v.id,
      ]),
      /done and can't be changed/,
    );
    await assert.rejects(
      sql(`update scheduled_visits set outcome = 'won' where id = $1`, [v.id]),
      /visits_outcome_won_value/,
      'won without a value is refused by the database too',
    );
  });

  it('filters done visits by outcome', async () => {
    const v = await doneVisit();
    const none = await api('GET', `/admin/v1/visits?outcome=none&q=${v.reference}`, { auth: owner });
    assert.deepEqual(
      none.body.items.map((x) => x.id),
      [v.id],
    );
    await outcome(v, { outcome: 'lost', lostReason: 'no_response' });
    const lost = await api('GET', `/admin/v1/visits?outcome=lost,won&q=${v.reference}`, { auth: owner });
    assert.deepEqual(
      lost.body.items.map((x) => x.outcome),
      ['lost'],
    );
    const stillNone = await api('GET', `/admin/v1/visits?outcome=none&q=${v.reference}`, { auth: owner });
    assert.equal(stillNone.body.items.length, 0);
    assert.equal((await api('GET', '/admin/v1/visits?outcome=bogus', { auth: owner })).status, 400);
  });
});

describe('sales report', () => {
  it('turns enquiries into a funnel by channel and postcode district', async () => {
    const channel = `e2e_${RUN}`;
    const w = await doneVisit(channel, 'NG9 1AA');
    const wv = await outcome(w, { outcome: 'won', jobValuePence: 300_000 });
    assert.equal(wv.status, 200);
    const l = await doneVisit(channel, 'NG9 1AB');
    assert.equal((await outcome(l, { outcome: 'lost', lostReason: 'price' })).status, 200);
    await doneVisit(channel, 'NG9 1AC'); // done, nothing recorded
    await visitFor(await quote(channel, 'NG9 1AD')); // booked, not done
    await quote(channel, 'NG9 1AE'); // just an enquiry

    const r = await api('GET', `/admin/v1/sales/report?from=${inDays(-1)}&to=${londonToday()}`, { auth: owner });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    const row = r.body.byChannel.find((c) => c.channel === channel);
    assert.deepEqual(row, {
      channel,
      enquiries: 5,
      visits: 4,
      visitsDone: 3,
      won: 1,
      lost: 1,
      waiting: 0,
      unrecorded: 1,
      wonValuePence: 300_000,
    });
    const ng9 = r.body.byDistrict.find((d) => d.district === 'NG9');
    assert.ok(ng9 && ng9.enquiries >= 5 && ng9.wonValuePence >= 300_000, JSON.stringify(ng9));
    assert.deepEqual(ng9.areas, ['Beeston']);
    assert.ok(r.body.totals.enquiries >= 5);

    // A period before any of it holds none of this run's enquiries.
    const old = await api('GET', '/admin/v1/sales/report?from=2020-01-01&to=2020-01-31', { auth: owner });
    assert.equal(old.status, 200);
    assert.equal(old.body.totals.enquiries, 0);

    // Defaults to the last 90 days.
    const def = await api('GET', '/admin/v1/sales/report', { auth: owner });
    assert.equal(def.body.to, londonToday());
    assert.equal(def.body.from, inDays(-89));
  });

  it('is Owner only and checks the dates', async () => {
    assert.equal((await api('GET', '/admin/v1/sales/report', { auth: worker })).status, 403);
    assert.equal((await api('GET', '/admin/v1/sales/report')).status, 401);
    assert.equal(
      (await api('GET', '/admin/v1/sales/report?from=2026-12-10&to=2026-12-01', { auth: owner })).status,
      400,
    );
    assert.equal(
      (await api('GET', '/admin/v1/sales/report?from=2010-01-01&to=2026-12-01', { auth: owner })).status,
      400,
    );
    assert.equal((await api('GET', '/admin/v1/sales/report?from=yesterday', { auth: owner })).status, 400);
  });
});
