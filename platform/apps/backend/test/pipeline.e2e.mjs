// Sales pipeline end to end (BUSINESS-RULES #20): lead → quotation → accepted → booked job → done,
// through the built API against real Postgres, checking that the lead stays in step at every move and
// that each loophole is closed. Run: pnpm test:e2e (DATABASE_URL = nxtgen_api role, MIGRATION_DATABASE_URL = owner)
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { api, createAdmins, deactivateAdmins, sql, startApi, stopApi, token } from './harness.mjs';

const RUN = Date.now().toString(36);
const EDITOR = '5a5a5a5a-0000-4000-8000-0000000000b1';
let ed;
let serviceId;
const slots = [];

const lead = async (id) => (await api('GET', `/admin/v1/leads/${id}`, { auth: ed })).body;
const quotation = async (id) => (await api('GET', `/admin/v1/quotations/${id}`, { auth: ed })).body;
const status = async (id, to, extra = {}) => {
  const q = await quotation(id);
  return api('POST', `/admin/v1/quotations/${id}/status`, {
    auth: ed,
    body: { status: to, version: q.version, ...extra },
  });
};

describe('sales pipeline', () => {
  before(async () => {
    await createAdmins([{ id: EDITOR, email: `pipeline.${RUN}@e2e.test`, name: 'Pipeline Editor', role: 'editor' }]);
    ed = `Bearer ${await token(EDITOR)}`;
    [{ id: serviceId }] = await sql(
      `insert into services (name, slug, status) values ('Pipeline install', $1, 'active') returning id`,
      [`pipeline-install-${RUN}`],
    );
    // Three future slots for this run's own team, so nothing else competes for them.
    for (const days of [3, 4, 5]) {
      const [s] = await sql(
        `insert into availability_slots (resource_key, service_id, starts_at, ends_at, timezone, capacity)
         values ($1, $2, date_trunc('hour', now()) + make_interval(days => $3), date_trunc('hour', now()) + make_interval(days => $3, hours => 3), 'Europe/London', 1)
         returning id`,
        [`pipeline-${RUN}`, serviceId, days],
      );
      slots.push(s.id);
    }
    await startApi();
  });
  after(async () => {
    stopApi();
    await deactivateAdmins([EDITOR]);
  });

  let leadId, quoteId, firstJob;

  it('a phone lead can be worked manually until it has a quotation', async () => {
    const r = await api('POST', '/admin/v1/leads', {
      auth: ed,
      body: {
        fullName: 'Pipeline Customer',
        phone: `07123 ${String(Math.floor(Math.random() * 900000) + 100000)}`,
        source: 'phone',
      },
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    leadId = r.body.id;
    const l = await lead(leadId);
    assert.equal(l.statusAutomatic, false);
    const u = await api('PATCH', `/admin/v1/leads/${leadId}`, {
      auth: ed,
      body: { status: 'contacted', version: l.version },
    });
    assert.equal(u.status, 200);
    assert.equal(u.body.status, 'contacted');
  });

  it('starting a quotation from the lead links both and qualifies the lead', async () => {
    const r = await api('POST', `/admin/v1/leads/${leadId}/quotations`, {
      auth: ed,
      body: { serviceId, message: 'Two bedrooms, wall units' },
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    quoteId = r.body.id;
    assert.equal(r.body.leadId, leadId);
    assert.equal(r.body.channel, 'phone');
    assert.equal(r.body.status, 'new');
    assert.equal(r.body.jobStage, null);
    const l = await lead(leadId);
    assert.equal(l.status, 'qualified');
    assert.equal(l.statusAutomatic, true);
    assert.deepEqual(
      l.quotations.map((q) => q.id),
      [quoteId],
    );
  });

  it('refuses to hand-set the status of a lead that has a pipeline', async () => {
    const l = await lead(leadId);
    const r = await api('PATCH', `/admin/v1/leads/${leadId}`, {
      auth: ed,
      body: { status: 'lost', lostReason: 'Went quiet', version: l.version },
    });
    assert.equal(r.status, 422);
    assert.equal(r.body.error.code, 'INVALID_TRANSITION');
    assert.match(r.body.error.message, /follows its quotations/);
  });

  it('refuses to book a job before the quotation is accepted', async () => {
    const q = await quotation(quoteId);
    const r = await api('POST', `/admin/v1/quotations/${quoteId}/appointments`, {
      auth: ed,
      body: { slotId: slots[0], version: q.version },
    });
    assert.equal(r.status, 422);
    assert.equal(r.body.error.code, 'INVALID_TRANSITION');
  });

  it('quoted → lead proposal; accepted → lead won and converted', async () => {
    await sql(
      `insert into quotation_items (quotation_id, description, quantity, unit, unit_amount_minor, discount_minor, line_total_minor, snapshot, sort_order)
       values ($1, 'Wall-mounted split, installed', 1, 'fixed', 180000, 0, 180000, '{}', 0)`,
      [quoteId],
    );
    assert.equal((await status(quoteId, 'in_review')).status, 200);
    const quoted = await status(quoteId, 'quoted');
    assert.equal(quoted.status, 200, JSON.stringify(quoted.body));
    assert.equal((await lead(leadId)).status, 'proposal');
    assert.equal((await status(quoteId, 'accepted')).status, 200);
    const l = await lead(leadId);
    assert.equal(l.status, 'won');
    assert.equal(l.convertedQuotationId, quoteId);
    assert.equal((await quotation(quoteId)).jobStage, 'to_schedule');
  });

  it('books the job from the accepted quotation, linked to quotation and lead', async () => {
    const q = await quotation(quoteId);
    const r = await api('POST', `/admin/v1/quotations/${quoteId}/appointments`, {
      auth: ed,
      body: { slotId: slots[0], version: q.version, notes: 'Park on the drive' },
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    firstJob = r.body;
    assert.equal(firstJob.quotationId, quoteId);
    assert.equal(firstJob.leadId, leadId);
    assert.equal(firstJob.status, 'confirmed');
    assert.equal((await quotation(quoteId)).jobStage, 'scheduled');
    const l = await lead(leadId);
    assert.equal(l.convertedAppointmentId, firstJob.id);
    assert.equal(l.appointments[0].quotationId, quoteId);
    assert.equal(l.quotations[0].jobStage, 'scheduled');
    const [{ n }] = await sql(
      `select count(*)::int as n from outbox_events where topic = 'appointment.booked' and aggregate_id = $1`,
      [firstJob.id],
    );
    assert.equal(n, 1, 'customer confirmation queued');
  });

  it('closes the loopholes: second live job, deleting the quotation, stale version', async () => {
    const q = await quotation(quoteId);
    const second = await api('POST', `/admin/v1/quotations/${quoteId}/appointments`, {
      auth: ed,
      body: { slotId: slots[1], version: q.version },
    });
    assert.equal(second.status, 422);
    assert.match(second.body.error.message, /already has a booked job/);
    const [{ booked }] = await sql(`select booked_count as booked from availability_slots where id = $1`, [slots[1]]);
    assert.equal(booked, 0, 'refused booking did not hold the slot');

    const del = await api('DELETE', `/admin/v1/quotations/${quoteId}?version=${q.version}`, { auth: ed });
    assert.ok([403, 422].includes(del.status), `delete refused (got ${del.status})`);

    const stale = await api('POST', `/admin/v1/quotations/${quoteId}/appointments`, {
      auth: ed,
      body: { slotId: slots[1], version: q.version - 1 },
    });
    assert.equal(stale.status, 409);
  });

  it('a cancelled job keeps the deal won and can be re-booked', async () => {
    const cancel = await api('POST', `/admin/v1/appointments/${firstJob.id}/cancel`, {
      auth: ed,
      body: { version: firstJob.version, reason: 'Customer away that week' },
    });
    assert.ok(cancel.status < 300, JSON.stringify(cancel.body));
    assert.equal((await quotation(quoteId)).jobStage, 'to_schedule');
    let l = await lead(leadId);
    assert.equal(l.status, 'won');
    assert.equal(l.convertedAppointmentId, null);

    const q = await quotation(quoteId);
    const again = await api('POST', `/admin/v1/quotations/${quoteId}/appointments`, {
      auth: ed,
      body: { slotId: slots[2], version: q.version },
    });
    assert.equal(again.status, 201, JSON.stringify(again.body));
    l = await lead(leadId);
    assert.equal(l.convertedAppointmentId, again.body.id);

    // The team has been: move the job into the past (as time would), then complete it.
    await sql(
      `update appointments set starts_at = now() - interval '4 hours', ends_at = now() - interval '1 hour' where id = $1`,
      [again.body.id],
    );
    const v = (await api('GET', `/admin/v1/appointments/${again.body.id}`, { auth: ed })).body.version;
    const done = await api('POST', `/admin/v1/appointments/${again.body.id}/status`, {
      auth: ed,
      body: { status: 'completed', version: v },
    });
    assert.ok(done.status < 300, JSON.stringify(done.body));
    assert.equal((await quotation(quoteId)).jobStage, 'completed');
    assert.equal((await lead(leadId)).status, 'won');
  });

  it('records every automatic lead change on the lead timeline', async () => {
    const l = await lead(leadId);
    const automatic = l.activity.filter((a) => a.meta?.automatic).map((a) => a.meta.to);
    for (const s of ['qualified', 'proposal', 'won']) assert.ok(automatic.includes(s), `timeline has → ${s}`);
  });
});
