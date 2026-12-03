// Sales module end to end against the built API + real Postgres (RLS and grants included).
// Covers docs/SALES-REVAMP-SPEC.md: quotations, leads, scheduled visits, the Owner / Worker split,
// notifications and the removal of Booking.
// Run: pnpm test:e2e  (needs DATABASE_URL = nxtgen_api role, MIGRATION_DATABASE_URL = owner)
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { api, createAdmins, deactivateAdmins, sql, startApi, stopApi, token } from './harness.mjs';

const RUN = Date.now().toString(36);
const OWNER = '5a5a5a5a-0000-4000-8000-0000000000a1';
const INACTIVE = '5a5a5a5a-0000-4000-8000-0000000000a2';
const WORKER1 = '5a5a5a5a-0000-4000-8000-0000000000b1';
const WORKER2 = '5a5a5a5a-0000-4000-8000-0000000000b2';
const SUPER = '5a5a5a5a-0000-4000-8000-0000000000c1';
const ALL = [OWNER, INACTIVE, WORKER1, WORKER2, SUPER];
let owner, worker1, worker2, superAdmin;

const uniq = (p) => `${p}.${RUN}.${Math.random().toString(36).slice(2, 7)}`;
const phoneSeq = (() => {
  let n = Math.floor(Math.random() * 400000) + 100000;
  return () => `07912 ${String(n++).padStart(6, '0')}`;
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
    { id: OWNER, email: 'sales-owner@e2e.test', name: 'E2E Owner', role: 'super_admin' },
    { id: INACTIVE, email: 'sales-inactive@e2e.test', name: 'E2E Former Worker', role: 'worker' },
    { id: WORKER1, email: 'sales-w1@e2e.test', name: 'E2E Worker One', role: 'worker' },
    { id: WORKER2, email: 'sales-w2@e2e.test', name: 'E2E Worker Two', role: 'worker' },
    { id: SUPER, email: 'sales-super@e2e.test', name: 'E2E Super', role: 'super_admin' },
  ]);
  await startApi();
  await deactivateAdmins([INACTIVE]);
  [owner, , worker1, worker2, superAdmin] = await Promise.all(ALL.map(async (id) => `Bearer ${await token(id)}`));
});
after(async () => {
  try {
    // Close this run's visits (no signed-in user here, so name who completed them).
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

/** A customer fills in the website's quotation form. */
async function submitQuote(patch = {}) {
  const form = await api('GET', '/public/v1/forms/quote');
  assert.equal(form.status, 200, 'the quote form is published');
  const fields = new Set(form.body.schema.fields.map((f) => f.key));
  const answers = {
    full_name: 'E2E Customer',
    email: `${uniq('e2e.q')}@example.com`,
    phone: phoneSeq(),
    postcode: 'ng9 2ab',
    service: 'servicing',
    property_type: 'house',
    consent: true,
    ...(fields.has('address') ? { address: '12 High Street, Beeston' } : {}),
    ...patch,
  };
  const r = await api('POST', '/public/v1/forms/quote/submissions', {
    body: { versionId: form.body.versionId, answers },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const found = await api('GET', `/admin/v1/quotations?q=${r.body.reference}`, { auth: owner });
  assert.equal(found.body.items.length, 1);
  return { receipt: r.body, quotation: found.body.items[0] };
}

/** A visitor sends the contact form (or a call-back request). */
async function submitLead(patch = {}) {
  const email = patch.email ?? `${uniq('e2e.l')}@example.com`;
  const r = await api('POST', '/public/v1/leads', {
    body: {
      kind: 'contact_form',
      fullName: 'E2E Lead',
      email,
      phone: phoneSeq(),
      service: 'Servicing / maintenance',
      message: 'Hello',
      ...patch,
    },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const found = await api('GET', `/admin/v1/leads?q=${encodeURIComponent(email)}`, { auth: owner });
  assert.equal(found.body.items.length, 1, `lead for ${email}`);
  return found.body.items[0];
}

async function scheduleFromQuote(assigneeId = WORKER1, patch = {}) {
  const { quotation } = await submitQuote();
  const r = await api('POST', `/admin/v1/quotations/${quotation.id}/schedule-visit`, {
    auth: owner,
    body: {
      version: quotation.version,
      dueDate: inDays(2),
      dueTime: '09:30',
      assigneeId,
      brief: 'Bring the ladder',
      ...patch,
    },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  return r.body;
}

// ============================================================ quotations
describe('quotations', () => {
  it('a website submission lands as New with a reference and no price', async () => {
    const { receipt, quotation } = await submitQuote();
    assert.match(receipt.reference, /^Q-\d{4}-\d{6}$/);
    assert.equal(receipt.estimateMinor, undefined);
    assert.equal(quotation.status, 'new');
    assert.equal(quotation.postcode, 'NG9 2AB');
    assert.match(quotation.phoneE164, /^\+447912/);
    const detail = await api('GET', `/admin/v1/quotations/${quotation.id}`, { auth: owner });
    assert.deepEqual(detail.body.actions, ['schedule', 'reject', 'expire']);
    assert.match(detail.body.serviceName, /^Servicing/, 'linked to the service the customer chose');
    assert.ok(detail.body.formVersion.schema.fields.length > 0);
    const events = await sql(`select topic from outbox_events where aggregate_id = $1`, [quotation.id]);
    assert.deepEqual(
      events.map((e) => e.topic),
      ['quotation.submitted'],
    );
    const bell = await sql(
      `select kind, link from admin_notifications n join outbox_events e on e.id = n.source_event_id where e.aggregate_id = $1`,
      [quotation.id],
    );
    assert.deepEqual(bell, [{ kind: 'quotation', link: `/quotations/${quotation.id}` }]);
  });

  it('is validated against the published form', async () => {
    const form = await api('GET', '/public/v1/forms/quote');
    const bad = await api('POST', '/public/v1/forms/quote/submissions', {
      body: { versionId: form.body.versionId, answers: { full_name: 'X', email: 'nope', phone: '1', consent: true } },
    });
    assert.equal(bad.status, 400);
    assert.ok(bad.body.error.details.fields.email);
  });

  it('only Owners can see Sales (workers get 403)', async () => {
    for (const who of [worker1, worker2]) {
      assert.equal((await api('GET', '/admin/v1/quotations', { auth: who })).status, 403);
      assert.equal((await api('GET', '/admin/v1/leads', { auth: who })).status, 403);
    }
    assert.equal((await api('GET', '/admin/v1/quotations')).status, 401);
  });

  it('reject needs remarks and is final', async () => {
    const { quotation: q } = await submitQuote();
    const empty = await api('POST', `/admin/v1/quotations/${q.id}/reject`, {
      auth: owner,
      body: { version: q.version, remarks: '  ' },
    });
    assert.equal(empty.status, 400);
    const r = await api('POST', `/admin/v1/quotations/${q.id}/reject`, {
      auth: owner,
      body: { version: q.version, remarks: 'Outside our area' },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.status, 'rejected');
    assert.equal(r.body.rejectionRemarks, 'Outside our area');
    const again = await api('POST', `/admin/v1/quotations/${q.id}/expire`, {
      auth: owner,
      body: { version: r.body.version },
    });
    assert.equal(again.body.error.code, 'INVALID_TRANSITION');
    const detail = await api('GET', `/admin/v1/quotations/${q.id}`, { auth: owner });
    assert.deepEqual(detail.body.actions, []);
    assert.ok(detail.body.activity.some((a) => a.kind === 'status_change' && a.body === 'Rejected: Outside our area'));
  });

  it('expire, notes during review, and stale versions', async () => {
    const { quotation: q } = await submitQuote();
    const note = await api('POST', `/admin/v1/quotations/${q.id}/activity`, {
      auth: owner,
      body: { kind: 'call', body: 'Left a voicemail' },
    });
    assert.equal(note.status, 201);
    assert.ok(note.body.authorName, 'notes carry the author');
    assert.equal(note.body.authorId, OWNER);
    const expired = await api('POST', `/admin/v1/quotations/${q.id}/expire`, {
      auth: owner,
      body: { version: q.version },
    });
    assert.equal(expired.body.status, 'expired');
    const stale = await api('POST', `/admin/v1/quotations/${q.id}/reject`, {
      auth: owner,
      body: { version: q.version, remarks: 'x' },
    });
    assert.ok(['VERSION_CONFLICT', 'INVALID_TRANSITION'].includes(stale.body.error.code));
  });

  it('schedule visit: copies the customer onto the visit, moves the quotation, emails the assignee', async () => {
    const { quotation, visit } = await scheduleFromQuote(WORKER1);
    assert.equal(quotation.status, 'scheduled');
    assert.match(visit.reference, /^V-\d{4}-\d{6}$/);
    assert.equal(visit.sourceType, 'quotation');
    assert.equal(visit.sourceId, quotation.id);
    assert.equal(visit.assignedTo, WORKER1);
    assert.equal(visit.assigneeName, 'E2E Worker One');
    assert.equal(visit.customerName, quotation.customerName);
    assert.equal(visit.postcode, 'NG9 2AB');
    assert.match(visit.serviceLabel, /^Servicing/);
    assert.equal(visit.dueTime, '09:30');
    const events = await sql(`select topic, payload from outbox_events where aggregate_id = $1`, [visit.id]);
    assert.equal(events[0].topic, 'visit.assigned');
    assert.equal(events[0].payload.assigneeId, WORKER1);
    const detail = await api('GET', `/admin/v1/quotations/${quotation.id}`, { auth: owner });
    assert.equal(detail.body.visit.id, visit.id);
  });

  it('refuses a past date, a former worker as assignee and a stale version', async () => {
    const { quotation: q } = await submitQuote();
    const base = { version: q.version, dueDate: inDays(1), assigneeId: WORKER1 };
    const past = await api('POST', `/admin/v1/quotations/${q.id}/schedule-visit`, {
      auth: owner,
      body: { ...base, dueDate: inDays(-1) },
    });
    assert.equal(past.status, 400);
    const toViewer = await api('POST', `/admin/v1/quotations/${q.id}/schedule-visit`, {
      auth: owner,
      body: { ...base, assigneeId: INACTIVE },
    });
    assert.equal(toViewer.body.error.code, 'INVALID_TRANSITION');
    const stale = await api('POST', `/admin/v1/quotations/${q.id}/schedule-visit`, {
      auth: owner,
      body: { ...base, version: q.version + 5 },
    });
    assert.equal(stale.body.error.code, 'VERSION_CONFLICT');
    const ok = await api('POST', `/admin/v1/quotations/${q.id}/schedule-visit`, {
      auth: owner,
      body: { ...base, assigneeId: OWNER },
    });
    assert.equal(ok.status, 201, 'the owner can assign a visit to themself');
  });

  it('only New quotations can be deleted', async () => {
    const { quotation: q } = await submitQuote();
    assert.equal(
      (await api('DELETE', `/admin/v1/quotations/${q.id}`, { auth: owner, body: { version: q.version } })).status,
      204,
    );
    assert.equal((await api('GET', `/admin/v1/quotations/${q.id}`, { auth: owner })).status, 404);
  });
});

// ============================================================ leads
describe('leads', () => {
  it('a contact form becomes a New lead linked to the service it names; a repeat joins it', async () => {
    const email = `${uniq('e2e.repeat')}@example.com`;
    const lead = await submitLead({ email });
    assert.equal(lead.status, 'new');
    assert.equal(lead.source, 'contact_form');
    assert.equal(lead.serviceLabel, 'Servicing / maintenance');
    assert.ok(lead.serviceId);
    assert.match(lead.reference, /^L-\d{4}-\d{6}$/);
    const again = await submitLead({ email, message: 'Any news?' });
    assert.equal(again.id, lead.id);
    assert.equal(again.submissionCount, 2);
    const detail = await api('GET', `/admin/v1/leads/${lead.id}`, { auth: owner });
    assert.ok(detail.body.activity.some((a) => a.kind === 'system' && a.body.includes('Any news?')));
  });

  it('discovery call → contacted → visit scheduled; final states stay final', async () => {
    const lead = await submitLead({ kind: 'callback', fullName: 'Call Me' });
    const call = await api('POST', `/admin/v1/leads/${lead.id}/activity`, {
      auth: owner,
      body: { kind: 'call', body: 'Wants two rooms' },
    });
    assert.equal(call.status, 201);
    const fresh = (await api('GET', `/admin/v1/leads/${lead.id}`, { auth: owner })).body;
    assert.ok(fresh.lastContactedAt, 'a logged call stamps last contacted');
    const contacted = await api('POST', `/admin/v1/leads/${lead.id}/mark-contacted`, {
      auth: owner,
      body: { version: fresh.version },
    });
    assert.equal(contacted.body.status, 'contacted');
    const sched = await api('POST', `/admin/v1/leads/${lead.id}/schedule-visit`, {
      auth: owner,
      body: { version: contacted.body.version, dueDate: inDays(3), assigneeId: WORKER2, addressLine: '3 Mill Lane' },
    });
    assert.equal(sched.status, 201, JSON.stringify(sched.body));
    assert.equal(sched.body.lead.status, 'visit_scheduled');
    assert.equal(sched.body.visit.sourceType, 'lead');
    assert.equal(sched.body.visit.addressLine, '3 Mill Lane');
    const no = await api('POST', `/admin/v1/leads/${lead.id}/mark-not-interested`, {
      auth: owner,
      body: { version: sched.body.lead.version },
    });
    assert.equal(no.body.error.code, 'INVALID_TRANSITION');
  });

  it('not interested keeps the reason and all activity', async () => {
    const lead = await submitLead();
    await api('POST', `/admin/v1/leads/${lead.id}/activity`, { auth: owner, body: { body: 'Spoke briefly' } });
    const r = await api('POST', `/admin/v1/leads/${lead.id}/mark-not-interested`, {
      auth: owner,
      body: { version: lead.version, reason: 'Went elsewhere' },
    });
    assert.equal(r.body.status, 'not_interested');
    const detail = (await api('GET', `/admin/v1/leads/${lead.id}`, { auth: owner })).body;
    assert.deepEqual(detail.nextStatuses, []);
    assert.ok(detail.activity.some((a) => a.body === 'Spoke briefly'));
    assert.ok(detail.activity.some((a) => a.body === 'Marked not interested: Went elsewhere'));
  });

  it('manual leads need an email or a valid phone, and are not announced', async () => {
    const bad = await api('POST', '/admin/v1/leads', { auth: owner, body: { fullName: 'Nobody', phone: '12345678' } });
    assert.equal(bad.status, 400);
    const ok = await api('POST', '/admin/v1/leads', { auth: owner, body: { fullName: 'Walk In', phone: phoneSeq() } });
    assert.equal(ok.status, 201, JSON.stringify(ok.body));
    assert.equal(ok.body.source, 'manual');
    assert.equal(ok.body.outcome, 'created');
    assert.equal(
      (await sql(`select count(*)::int as n from outbox_events where aggregate_id = $1`, [ok.body.id]))[0].n,
      0,
    );
  });
});

// ============================================================ visits and the worker view
describe('visits', () => {
  it('a worker sees only their own visits; another worker gets 404', async () => {
    const { visit } = await scheduleFromQuote(WORKER1);
    const mine = await api('GET', '/admin/v1/visits?pageSize=100', { auth: worker1 });
    assert.equal(mine.status, 200);
    assert.ok(mine.body.items.some((v) => v.id === visit.id));
    assert.ok(mine.body.items.every((v) => v.assignedTo === WORKER1));
    const theirs = await api('GET', `/admin/v1/visits?assignedTo=${WORKER1}&pageSize=100`, { auth: worker2 });
    assert.ok(
      theirs.body.items.every((v) => v.assignedTo === WORKER2),
      'assignedTo is ignored for workers',
    );
    assert.equal((await api('GET', `/admin/v1/visits/${visit.id}`, { auth: worker2 })).status, 404);
    const own = (await api('GET', `/admin/v1/visits/${visit.id}`, { auth: worker1 })).body;
    assert.equal(own.source, null, 'workers do not see the source quotation');
    assert.equal(own.canEdit, false);
    assert.equal(own.canComplete, true);
    assert.equal(own.brief, 'Bring the ladder');
  });

  it('a worker cannot reschedule, reassign or list assignees', async () => {
    const { visit } = await scheduleFromQuote(WORKER1);
    const r = await api('PATCH', `/admin/v1/visits/${visit.id}`, {
      auth: worker1,
      body: { version: visit.version, dueDate: inDays(5) },
    });
    assert.equal(r.status, 403);
    assert.equal((await api('GET', '/admin/v1/visits/assignees', { auth: worker1 })).status, 403);
    assert.equal((await api('GET', '/admin/v1/me', { auth: worker1 })).body.role, 'worker');
    assert.equal((await api('GET', '/admin/v1/services', { auth: worker1 })).status, 403, 'nothing outside visits');
    assert.equal((await api('GET', '/admin/v1/dashboard', { auth: worker1 })).status, 403);
  });

  it('the assignee marks it done with remarks; the owner is told; it is final', async () => {
    const { visit, quotation } = await scheduleFromQuote(WORKER1);
    const note = await api('POST', `/admin/v1/visits/${visit.id}/activity`, {
      auth: worker1,
      body: { kind: 'call', body: 'Running late' },
    });
    assert.equal(note.status, 201);
    assert.equal(note.body.kind, 'note', 'workers write notes');
    const empty = await api('POST', `/admin/v1/visits/${visit.id}/complete`, {
      auth: worker1,
      body: { version: visit.version, remarks: '' },
    });
    assert.equal(empty.status, 400);
    const other = await api('POST', `/admin/v1/visits/${visit.id}/complete`, {
      auth: worker2,
      body: { version: visit.version, remarks: 'x' },
    });
    assert.equal(other.status, 404);
    const done = await api('POST', `/admin/v1/visits/${visit.id}/complete`, {
      auth: worker1,
      body: { version: visit.version, remarks: 'Measured up, two indoor units' },
    });
    assert.equal(done.status, 200, JSON.stringify(done.body));
    assert.equal(done.body.status, 'done');
    assert.equal(done.body.completedBy, WORKER1);
    const q = (await api('GET', `/admin/v1/quotations/${quotation.id}`, { auth: owner })).body;
    assert.ok(
      q.activity.some((a) => a.body.includes('Measured up, two indoor units')),
      'remarks reach the quotation',
    );
    const bell = await sql(
      `select n.kind, n.link from admin_notifications n join outbox_events e on e.id = n.source_event_id where e.aggregate_id = $1 and e.topic = 'visit.completed'`,
      [visit.id],
    );
    assert.deepEqual(bell, [{ kind: 'visit_completed', link: `/visits/${visit.id}` }]);
    const late = await api('PATCH', `/admin/v1/visits/${visit.id}`, {
      auth: owner,
      body: { version: done.body.version, brief: 'x' },
    });
    assert.equal(late.body.error.code, 'INVALID_TRANSITION');
  });

  it('the owner reschedules and reassigns; the new assignee is emailed', async () => {
    const { visit } = await scheduleFromQuote(WORKER1);
    const r = await api('PATCH', `/admin/v1/visits/${visit.id}`, {
      auth: owner,
      body: { version: visit.version, assigneeId: WORKER2, dueDate: inDays(6), dueTime: null },
    });
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.assignedTo, WORKER2);
    assert.equal(r.body.dueTime, null);
    const topics = await sql(
      `select payload->>'assigneeId' as who from outbox_events where aggregate_id = $1 and topic = 'visit.assigned' order by id`,
      [visit.id],
    );
    assert.deepEqual(
      topics.map((t) => t.who),
      [WORKER1, WORKER2],
    );
    assert.equal(
      (await api('GET', `/admin/v1/visits/${visit.id}`, { auth: worker1 })).status,
      404,
      'worker 1 lost access',
    );
    const counts = (await api('GET', '/admin/v1/visits/counts', { auth: worker2 })).body;
    assert.ok(counts.scheduled >= 1);
  });

  it('views: overdue, today and upcoming use London dates', async () => {
    const { visit } = await scheduleFromQuote(WORKER2, { dueDate: londonToday() });
    const today = await api('GET', '/admin/v1/visits?view=today&pageSize=100', { auth: owner });
    assert.ok(today.body.items.some((v) => v.id === visit.id));
    const upcoming = await api('GET', '/admin/v1/visits?view=upcoming&pageSize=100', { auth: owner });
    assert.ok(!upcoming.body.items.some((v) => v.id === visit.id));
    await sql(`alter table scheduled_visits disable trigger visits_guard_update`);
    try {
      await sql(`update scheduled_visits set due_date = due_date - 3 where id = $1`, [visit.id]);
    } finally {
      await sql(`alter table scheduled_visits enable trigger visits_guard_update`);
    }
    const overdue = await api('GET', '/admin/v1/visits?view=overdue&pageSize=100', { auth: owner });
    const row = overdue.body.items.find((v) => v.id === visit.id);
    assert.ok(row && row.overdue === true);
  });

  it('someone holding scheduled visits cannot be deactivated', async () => {
    await scheduleFromQuote(WORKER2);
    const users = (await api('GET', '/admin/v1/users', { auth: superAdmin })).body;
    const w2 = users.find((u) => u.id === WORKER2);
    const r = await api('PATCH', `/admin/v1/users/${WORKER2}`, {
      auth: superAdmin,
      body: { version: w2.version, isActive: false },
    });
    assert.equal(r.body.error.code, 'INVALID_TRANSITION');
    assert.ok(r.body.error.details.visits.length >= 1);
  });
});

// ============================================================ two kinds of user
describe('roles', () => {
  it('only Worker and Owner can be given', async () => {
    const users = (await api('GET', '/admin/v1/users', { auth: superAdmin })).body;
    const w1 = users.find((u) => u.id === WORKER1);
    for (const role of ['viewer', 'editor', 'admin']) {
      const r = await api('PATCH', `/admin/v1/users/${WORKER1}`, {
        auth: superAdmin,
        body: { version: w1.version, role },
      });
      assert.equal(r.status, 400, `${role} refused`);
      const inv = await api('POST', '/admin/v1/users/invite', {
        auth: superAdmin,
        body: { email: `${uniq('inv')}@example.com`, fullName: 'Nobody', role },
      });
      assert.equal(inv.status, 400, `invite as ${role} refused`);
    }
    assert.ok(
      users.every((u) => ['worker', 'super_admin'].includes(u.roleKey)),
      'nobody holds another role',
    );
  });
});

// ============================================================ booking is gone
describe('booking removed', () => {
  it('has no public or admin booking endpoints', async () => {
    assert.equal((await api('GET', '/public/v1/availability')).status, 404);
    assert.equal((await api('POST', '/public/v1/bookings', { body: {} })).status, 404);
    assert.equal((await api('GET', '/admin/v1/appointments', { auth: owner })).status, 404);
    assert.equal((await api('POST', '/public/v1/quote-requests', { body: {} })).status, 404);
  });
});

// ============================================================ notifications
describe('notifications', () => {
  it('unread count is per person and clears when marked seen', async () => {
    await api('POST', '/admin/v1/notifications/seen', { auth: owner });
    assert.equal((await api('GET', '/admin/v1/notifications', { auth: owner })).body.unread, 0);
    await submitQuote();
    const mine = (await api('GET', '/admin/v1/notifications', { auth: owner })).body;
    assert.ok(mine.unread >= 1);
    assert.equal(mine.items[0].unread, true);
    await api('POST', '/admin/v1/notifications/seen', { auth: superAdmin });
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
