// Where enquiries come from: the API cleans the website's attribution (known keys only, own-site referrer
// dropped), derives the channel itself, keeps the first touch on repeat enquiries, and the admin lists
// filter by channel. Run: pnpm test:e2e  (needs DATABASE_URL = nxtgen_api role, MIGRATION_DATABASE_URL = owner)
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { api, createAdmins, deactivateAdmins, sql, startApi, stopApi, token } from './harness.mjs';

const RUN = Date.now().toString(36);
const OWNER = '5a5a5a5a-0000-4000-8000-0000000000a7';
let owner;
const email = (p) => `${p}.${RUN}.${Math.random().toString(36).slice(2, 7)}@example.com`;
let phoneN = Math.floor(Math.random() * 300000) + 600000;
const phone = () => `07123 ${String(phoneN++).padStart(6, '0')}`;

async function lead(addr, attribution) {
  const r = await api('POST', '/public/v1/leads', {
    body: {
      kind: 'contact_form',
      fullName: 'E2E Attribution',
      email: addr,
      phone: phone(),
      message: 'Hi',
      attribution,
    },
  });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const found = await api('GET', `/admin/v1/leads?q=${encodeURIComponent(addr)}`, { auth: owner });
  assert.equal(found.body.items.length, 1);
  return found.body.items[0];
}

function quoteBody(addr, attribution) {
  return {
    propertyType: 'domestic',
    building: 'semi',
    size: 'medium',
    unit: 'm',
    rooms: [
      {
        name: 'Bedroom',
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
      lastName: 'Attribution',
      email: addr,
      phone: phone(),
      postcode: 'NG15 7AA',
      callbackTime: 'morning',
      notes: '',
      consent: true,
    },
    attribution,
  };
}

before(async () => {
  await createAdmins([
    { id: OWNER, email: 'attribution-owner@e2e.test', name: 'E2E Attribution Owner', role: 'super_admin' },
  ]);
  await startApi();
  owner = `Bearer ${await token(OWNER)}`;
});

after(async () => {
  stopApi();
  // Test leads are soft-deleted (activity rows reference them), like spam deleted from the Hub.
  await sql(`update leads set deleted_at = now() where full_name = 'E2E Attribution' and deleted_at is null`);
  await deactivateAdmins([OWNER]);
});

describe('enquiry attribution', () => {
  it('cleans what the browser sends and derives the channel on the server', async () => {
    const l = await lead(email('google'), {
      landing_path: '/areas/hucknall',
      form_path: '/contact',
      referrer: 'https://www.google.co.uk/',
      channel: 'direct', // never trusted
      evil: '<script>',
      utm_term: 'x'.repeat(400),
    });
    assert.equal(l.attribution.channel, 'google_organic');
    assert.equal(l.attribution.landing_path, '/areas/hucknall');
    assert.equal(l.attribution.form_path, '/contact');
    assert.equal(l.attribution.evil, undefined);
    assert.equal(l.attribution.utm_term.length, 300);
  });

  it('drops a referrer from our own site', async () => {
    const l = await lead(email('own'), { landing_path: '/get-a-quote', referrer: 'http://localhost:3000/areas' });
    assert.equal(l.attribution.referrer, undefined);
    assert.equal(l.attribution.channel, 'direct');
  });

  it('keeps the first touch when the same person enquires again', async () => {
    const addr = email('repeat');
    const first = await lead(addr, { landing_path: '/areas/newark', referrer: 'https://www.bing.com/' });
    const again = await lead(addr, { landing_path: '/', utm_source: 'gbp', utm_medium: 'organic' });
    assert.equal(again.id, first.id);
    assert.equal(again.submissionCount, 2);
    assert.equal(again.attribution.channel, 'bing_organic');
    assert.equal(again.attribution.landing_path, '/areas/newark');
  });

  it('filters leads by channel', async () => {
    const addr = email('filter');
    await lead(addr, { landing_path: '/', referrer: 'https://l.instagram.com/' });
    const hit = await api('GET', `/admin/v1/leads?channel=social&q=${encodeURIComponent(addr)}`, { auth: owner });
    assert.equal(hit.body.items.length, 1);
    const miss = await api('GET', `/admin/v1/leads?channel=google_organic&q=${encodeURIComponent(addr)}`, {
      auth: owner,
    });
    assert.equal(miss.body.items.length, 0);
    const bad = await api('GET', '/admin/v1/leads?channel=nonsense', { auth: owner });
    assert.equal(bad.status, 400);
  });

  it('stores no attribution on a lead typed in by the Owner', async () => {
    const r = await api('POST', '/admin/v1/leads', {
      auth: owner,
      body: { fullName: 'E2E Attribution', phone: phone() },
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    const l = (await api('GET', `/admin/v1/leads/${r.body.id}`, { auth: owner })).body;
    assert.deepEqual(l.attribution, {});
  });

  it('tags website quotes with their channel and form, and filters quotations by channel', async () => {
    const r = await api('POST', '/public/v1/quote-requests', {
      body: quoteBody(email('quote'), { landing_path: '/areas/hucknall', utm_source: 'gbp', utm_medium: 'organic' }),
    });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    const ref = r.body.reference;
    const hit = await api('GET', `/admin/v1/quotations?channel=google_maps&q=${ref}`, { auth: owner });
    assert.equal(hit.body.items.length, 1);
    assert.equal(hit.body.items[0].attribution.form, 'website-quote');
    assert.equal(hit.body.items[0].attribution.channel, 'google_maps');
    const miss = await api('GET', `/admin/v1/quotations?channel=direct&q=${ref}`, { auth: owner });
    assert.equal(miss.body.items.length, 0);
  });
});
