import { describe, expect, it } from 'vitest';
import { attributionSummary, classifyAttribution, normalizeAttribution } from './attribution';

describe('classifyAttribution', () => {
  const cases: [Record<string, string>, string][] = [
    [{ landing_path: '/', referrer: 'https://www.google.co.uk/' }, 'google_organic'],
    [{ landing_path: '/', referrer: 'https://www.google.com/search?q=x' }, 'google_organic'],
    [{ landing_path: '/', referrer: 'https://maps.google.com/' }, 'google_maps'],
    [
      { landing_path: '/', utm_source: 'gbp', utm_medium: 'organic', referrer: 'https://www.google.com/' },
      'google_maps',
    ],
    [{ landing_path: '/', gclid: 'abc', referrer: 'https://www.google.com/' }, 'google_ads'],
    [{ landing_path: '/', utm_source: 'google', utm_medium: 'cpc' }, 'google_ads'],
    [{ landing_path: '/', referrer: 'https://www.bing.com/' }, 'bing_organic'],
    [{ landing_path: '/', referrer: 'https://duckduckgo.com/' }, 'other_search'],
    [{ landing_path: '/', referrer: 'https://chatgpt.com/' }, 'ai_assistant'],
    [{ landing_path: '/', referrer: 'https://l.instagram.com/' }, 'social'],
    [{ landing_path: '/', utm_source: 'instagram', utm_medium: 'bio' }, 'social'],
    [{ landing_path: '/', fbclid: 'x' }, 'social'],
    [{ landing_path: '/', utm_medium: 'email', utm_source: 'mailchimp' }, 'email'],
    [{ landing_path: '/', utm_source: 'flyer', utm_campaign: 'spring' }, 'campaign'],
    [{ landing_path: '/', referrer: 'https://www.checkatrade.com/trades/x' }, 'referral'],
    [{ landing_path: '/areas/hucknall' }, 'direct'],
    [{}, 'unknown'],
  ];
  it.each(cases)('%o → %s', (input, expected) => expect(classifyAttribution(input)).toBe(expected));

  it('treats malformed referrers as no referrer', () => {
    expect(classifyAttribution({ landing_path: '/', referrer: 'not a url' })).toBe('direct');
  });
});

describe('normalizeAttribution', () => {
  it('keeps known keys only, caps lengths and adds the channel', () => {
    const out = normalizeAttribution(
      {
        landing_path: '/areas/newark',
        referrer: 'https://www.google.co.uk/',
        evil: 'x',
        utm_term: 'a'.repeat(500),
        channel: 'direct',
      },
      ['nxtgenairconltd.com'],
    );
    expect(out).toEqual({
      landing_path: '/areas/newark',
      referrer: 'https://www.google.co.uk/',
      utm_term: 'a'.repeat(300),
      channel: 'google_organic',
    });
  });

  it('drops a referrer from our own site (and its www host)', () => {
    const out = normalizeAttribution(
      { landing_path: '/get-a-quote', referrer: 'https://www.nxtgenairconltd.com/areas' },
      ['nxtgenairconltd.com'],
    );
    expect(out.referrer).toBeUndefined();
    expect(out.channel).toBe('direct');
  });

  it('copes with junk input', () => {
    expect(normalizeAttribution(null)).toEqual({ channel: 'unknown' });
    expect(normalizeAttribution(['x'])).toEqual({ channel: 'unknown' });
    expect(normalizeAttribution({ landing_path: 5 })).toEqual({ channel: 'unknown' });
  });
});

describe('attributionSummary', () => {
  it('uses a stored channel, or classifies older records', () => {
    expect(attributionSummary({ channel: 'google_maps' }).label).toBe('Google Maps listing');
    expect(attributionSummary({ landing_path: '/x', referrer: 'https://www.bing.com/' })).toEqual({
      channel: 'bing_organic',
      label: 'Bing search',
      landing: '/x',
    });
    expect(attributionSummary({ channel: 'made-up', landing_path: '/' }).channel).toBe('direct');
  });
});
