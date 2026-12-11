// Captures real screens from the live NXTGEN website and admin portal (1600×1000 @2x).
//
//   node scripts/capture-screens.mjs [site|admin|visit] [name…]
//
// Admin pages need .session.json ({ auth: <localStorage "nxtgen-admin-auth"> }) taken from a signed-in tab.
import { chromium } from 'playwright';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(root, 'public', 'screens');
const SITE = 'https://nxtgen-aircon-website.onrender.com';
const ADMIN = 'https://nxtgen-aircon-admin.onrender.com';

const SITE_PAGES = {
  'site-home': '/',
  'site-quote': '/get-a-quote',
  'site-blog': '/blog',
  'site-services': '/services/installation',
  'site-areas': '/areas',
  'site-work': '/our-work',
  'site-contact': '/contact',
};

const ADMIN_PAGES = {
  dashboard: '/',
  quotations: '/quotations',
  leads: '/leads',
  visits: '/visits',
  estimator: '/quote-estimator',
  services: '/services',
  settings: '/settings',
  reviews: '/reviews',
  'our-work': '/our-work',
  areas: '/areas',
  users: '/users',
  audit: '/audit',
  forms: '/forms',
};

const [mode = 'all', ...only] = process.argv.slice(2);
const want = (name) => !only.length || only.includes(name);

const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 }, deviceScaleFactor: 2, colorScheme: 'light' });
if (mode !== 'site') {
  if (!existsSync(path.join(root, '.session.json'))) throw new Error('Missing .session.json');
  const { auth } = JSON.parse(readFileSync(path.join(root, '.session.json'), 'utf8'));
  await ctx.addInitScript(
    ([a, origin]) => {
      if (location.origin === origin) {
        localStorage.setItem('nxtgen-admin-auth', a);
        localStorage.setItem('nxtgen-theme', 'light');
      }
    },
    [auth, ADMIN],
  );
}
const page = await ctx.newPage();
const go = async (url) => {
  for (let i = 1; ; i++) {
    try {
      const res = await page.goto(url, { timeout: 120000 });
      // Render's free plan shows a "service waking up" page while the app cold-starts.
      for (let w = 0; w < 36 && /waking up|application loading/i.test(await page.innerText('body').catch(() => '')); w++) {
        await page.waitForTimeout(5000);
        if (w % 6 === 5) await page.goto(url, { timeout: 120000 });
      }
      return res;
    } catch (e) {
      if (i >= 4) throw e;
      console.warn('  retry', url, e.message.split('\n')[0]);
      await page.waitForTimeout(4000 * i);
    }
  }
};

async function settle(ms = 1500) {
  await page.waitForLoadState('networkidle', { timeout: 15000 }).catch(() => {});
  await page.waitForFunction(() => !document.querySelector('.animate-pulse, [aria-busy="true"]'), null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(ms);
}
const shot = async (name) => {
  await page.screenshot({ path: path.join(OUT, `${name}.png`) });
  console.log('✓', name, page.url());
};

if (mode === 'all' || mode === 'site') {
  for (const [name, seg] of Object.entries(SITE_PAGES)) {
    if (!want(name)) continue;
    await go(SITE + seg);
    await settle(2500);
    // let fade-up animations finish and hide the cookie banner if any
    await page.getByRole('button', { name: /accept|got it|ok/i }).first().click({ timeout: 1500 }).catch(() => {});
    await shot(name);
  }
  if (want('site-home-scroll')) {
    await go(SITE + '/');
    await settle(2000);
    await page.mouse.wheel(0, 1900);
    await page.waitForTimeout(2000);
    await shot('site-home-scroll');
  }
  if (want('site-quote-steps')) {
    await go(SITE + '/get-a-quote');
    await settle(2000);
    await page.mouse.wheel(0, 520);
    await page.waitForTimeout(1200);
    await shot('site-quote-steps');
  }
}

if (mode === 'all' || mode === 'admin') {
  for (const [name, seg] of Object.entries(ADMIN_PAGES)) {
    if (!want(name)) continue;
    await go(ADMIN + seg);
    await settle();
    if (page.url().includes('/login')) throw new Error('Session not accepted: sign in again and refresh .session.json');
    await shot(name);
  }
  if (want('notifications')) {
    await go(ADMIN + '/');
    await settle();
    await page.getByRole('button', { name: /^Notifications/ }).first().click();
    await page.waitForTimeout(1500);
    await shot('notifications');
  }
  if (want('quotation-detail')) {
    await go(ADMIN + '/quotations');
    await settle();
    await page.getByText('Sarah Mitchell').first().click();
    await settle();
    await shot('quotation-detail');
    await page.mouse.wheel(0, 700);
    await page.waitForTimeout(1200);
    await shot('quotation-detail-scroll');
  }
  if (want('lead-detail')) {
    await go(ADMIN + '/leads');
    await settle();
    await page.getByText('Mark Thompson').first().click();
    await settle();
    await shot('lead-detail');
  }
  if (want('estimator-scroll')) {
    await go(ADMIN + '/quote-estimator');
    await settle();
    for (const [i, y] of [900, 1000, 1000].entries()) {
      await page.mouse.move(1000, 600);
      await page.mouse.wheel(0, y);
      await page.waitForTimeout(1200);
      await shot(`estimator-${i + 2}`);
    }
  }
}

// Schedules a real visit for the first demo quotation (assigned to Kami, so Ian gets no email).
if (mode === 'visit') {
  await go(ADMIN + '/quotations');
  await settle();
  await page.getByText('Sarah Mitchell').first().click();
  await settle();
  await page.getByRole('button', { name: 'Schedule visit' }).first().click();
  await page.waitForTimeout(1200);
  const d = new Date(Date.now() + 4 * 864e5).toISOString().slice(0, 10);
  await page.fill('#visit-date', d);
  await page.fill('#visit-time', '10:00');
  await page.waitForFunction(() => { const s = document.querySelector('#visit-assignee'); return s && !s.disabled && s.options.length > 1; }, null, { timeout: 60000 });
  const opts = await page.locator('#visit-assignee option').allTextContents();
  const pick = opts.find((o) => /kami/i.test(o)) ?? opts[1];
  await page.selectOption('#visit-assignee', { label: pick });
  if (!(await page.inputValue('#visit-address'))) await page.fill('#visit-address', '14 Musters Road, West Bridgford, NG2 5GT');
  await page.fill('#visit-brief', 'Survey 2 rooms for a multi-split. Check outdoor unit spot on the rear wall and the consumer unit.');
  await page.waitForTimeout(600);
  await shot('schedule-dialog');
  await page.getByRole('dialog').getByRole('button', { name: 'Schedule visit' }).click();
  await settle(2500);
  await shot('quotation-scheduled');
  await go(ADMIN + '/visits');
  await settle();
  await shot('visits');
  await page.getByText('Sarah Mitchell').first().click().catch(() => {});
  await settle();
  await shot('visit-detail');
}

await browser.close();
