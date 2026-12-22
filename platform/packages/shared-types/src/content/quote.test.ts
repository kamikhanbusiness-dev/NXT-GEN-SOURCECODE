import { describe, expect, it } from 'vitest';
import { quoteEstimatorSchema } from './quote';
import defaults from './__fixtures__/quote-estimator.default.json';

describe('quoteEstimatorSchema', () => {
  it('accepts the launch pricing (seeded into the database)', () => {
    const r = quoteEstimatorSchema.safeParse(defaults);
    expect(r.success ? [] : r.error.issues).toEqual([]);
  });

  it('rejects a range whose minimum is above its maximum', () => {
    const bad = JSON.parse(JSON.stringify(defaults)) as typeof defaults;
    bad.addOns.wifi.price = [200, 100];
    const r = quoteEstimatorSchema.safeParse(bad);
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.path).toEqual(['addOns', 'wifi', 'price']);
  });

  it('rejects an unknown unit size', () => {
    const bad = JSON.parse(JSON.stringify(defaults)) as Record<string, unknown> & typeof defaults;
    (bad.unitTypes.wallSplit.perIndoorUnit as Record<string, unknown>)['9'] = [1, 2];
    expect(quoteEstimatorSchema.safeParse(bad).success).toBe(false);
  });
});

import { siteSettingsSchema, withContentDefaults, DEFAULT_SITE_CONTENT } from './site';

describe('site content defaults', () => {
  it('fills the content group for settings saved before it existed', () => {
    expect(withContentDefaults(undefined)).toEqual(DEFAULT_SITE_CONTENT);
    expect(withContentDefaults({ footer: { callTitle: 'Talk to us' } }).footer.callTitle).toBe('Talk to us');
    // Sibling keys the stored group doesn't have come from the defaults.
    const footer = withContentDefaults({ footer: { callTitle: 'Talk to us' } }).footer;
    expect(footer.payments).toEqual(DEFAULT_SITE_CONTENT.footer.payments);
    expect(footer.legalNote).toBe(DEFAULT_SITE_CONTENT.footer.legalNote);
    expect(withContentDefaults({ footer: { callTitle: '' } })).toEqual(DEFAULT_SITE_CONTENT); // invalid → defaults
  });
  it('defaults content when parsing old settings', () => {
    const r = siteSettingsSchema.shape.content.safeParse(undefined);
    expect(r.success && r.data.quotePage.ticker.length).toBe(4);
  });
});

describe('trust points', () => {
  it('upgrades plain-text trust points saved before icons existed', () => {
    const c = withContentDefaults({ quotePage: { ...DEFAULT_SITE_CONTENT.quotePage, highlights: ['Fully insured'] } });
    expect(c.quotePage.highlights).toEqual([{ icon: 'shield', text: 'Fully insured' }]);
  });
  it('keeps the chosen icon', () => {
    const c = withContentDefaults({
      quotePage: { ...DEFAULT_SITE_CONTENT.quotePage, highlights: [{ icon: 'pound', text: 'Fixed prices' }] },
    });
    expect(c.quotePage.highlights[0]).toEqual({ icon: 'pound', text: 'Fixed prices' });
  });
});
