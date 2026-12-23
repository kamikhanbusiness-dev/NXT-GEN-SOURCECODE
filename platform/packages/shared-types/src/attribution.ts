/**
 * Where an enquiry came from. The website records the visitor's first page view of the visit (landing
 * page, external referrer, campaign tags) and sends it with every form. The API cleans it with
 * `normalizeAttribution`, which also stores the derived `channel`; the admin portal shows it as "Source".
 */

export const ATTRIBUTION_CHANNELS = [
  'google_organic',
  'google_maps',
  'google_ads',
  'bing_organic',
  'other_search',
  'ai_assistant',
  'social',
  'email',
  'referral',
  'campaign',
  'direct',
  'unknown',
] as const;
export type AttributionChannel = (typeof ATTRIBUTION_CHANNELS)[number];

export const ATTRIBUTION_CHANNEL_LABELS: Record<AttributionChannel, string> = {
  google_organic: 'Google search',
  google_maps: 'Google Maps listing',
  google_ads: 'Google Ads',
  bing_organic: 'Bing search',
  other_search: 'Other search engine',
  ai_assistant: 'AI assistant',
  social: 'Social media',
  email: 'Email',
  referral: 'Another website',
  campaign: 'Tagged campaign',
  direct: 'Direct / typed in',
  unknown: 'Unknown',
};

/** Keys accepted from the website. Anything else is dropped. */
const KEYS = [
  'landing_path',
  'form_path',
  'referrer',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_term',
  'utm_content',
  'gclid',
  'gbraid',
  'wbraid',
  'msclkid',
  'fbclid',
  'first_seen_at',
] as const;
const MAX = 300;

/** Hostname of an http(s) URL, lower case, without "www." ('' when it isn't one). No URL global: runs anywhere. */
const host = (url: string | undefined) => {
  const m = url ? /^https?:\/\/(?:[^@/?#]*@)?([^/?#:]+)/i.exec(url.trim()) : null;
  return m?.[1] ? m[1].toLowerCase().replace(/^www\./, '') : '';
};
const is = (h: string, ...domains: string[]) => domains.some((d) => h === d || h.endsWith(`.${d}`));
const isGoogle = (h: string) => /(^|\.)google\.[a-z.]+$/.test(h);

/** The channel for a set of attribution values (also works on records saved before `channel` existed). */
export function classifyAttribution(a: Record<string, unknown> | null | undefined): AttributionChannel {
  if (!a || typeof a !== 'object') return 'unknown';
  const get = (k: string) => (typeof a[k] === 'string' ? (a[k] as string).trim().toLowerCase() : '');
  const source = get('utm_source');
  const medium = get('utm_medium');

  // Google Business Profile links carry ?utm_source=gbp (set on the profile's website button).
  if (['gbp', 'google_business', 'google-business', 'gmb', 'google_maps'].includes(source)) return 'google_maps';
  if (
    get('gclid') ||
    get('gbraid') ||
    get('wbraid') ||
    (source === 'google' && /^(cpc|ppc|paid|paidsearch)$/.test(medium))
  )
    return 'google_ads';
  if (medium === 'email' || source === 'newsletter') return 'email';
  if (
    /^(social|paid_social|paidsocial)$/.test(medium) ||
    ['instagram', 'facebook', 'ig', 'fb', 'tiktok', 'linkedin', 'x', 'twitter'].includes(source)
  )
    return 'social';
  if (source) return 'campaign';
  if (get('fbclid')) return 'social';
  if (get('msclkid')) return 'campaign';

  const h = host(typeof a.referrer === 'string' ? a.referrer : undefined);
  if (!h) return typeof a.landing_path === 'string' ? 'direct' : 'unknown';
  if (isGoogle(h)) return h.startsWith('maps.') ? 'google_maps' : 'google_organic';
  if (is(h, 'bing.com')) return 'bing_organic';
  if (is(h, 'duckduckgo.com', 'yahoo.com', 'ecosia.org', 'search.brave.com', 'yandex.com', 'startpage.com'))
    return 'other_search';
  if (
    is(h, 'chatgpt.com', 'chat.openai.com', 'perplexity.ai', 'copilot.microsoft.com', 'gemini.google.com', 'claude.ai')
  )
    return 'ai_assistant';
  if (
    is(
      h,
      'instagram.com',
      'facebook.com',
      'fb.com',
      'tiktok.com',
      'linkedin.com',
      'lnkd.in',
      't.co',
      'x.com',
      'twitter.com',
      'nextdoor.co.uk',
      'nextdoor.com',
      'youtube.com',
      'pinterest.com',
      'reddit.com',
    )
  )
    return 'social';
  if (is(h, 'mail.google.com', 'outlook.live.com', 'outlook.office.com', 'mail.yahoo.com')) return 'email';
  return 'referral';
}

/**
 * Cleans attribution sent by the browser: known keys only, strings capped at 300 characters, the
 * referrer kept only when it is another site, and the derived `channel` added (never trusted from the client).
 * `ownHosts` are this site's hostnames, so a referrer from our own pages doesn't count as a referral.
 */
export function normalizeAttribution(raw: unknown, ownHosts: string[] = []): Record<string, string> {
  const out: Record<string, string> = {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
    for (const k of KEYS) {
      const v = (raw as Record<string, unknown>)[k];
      if (typeof v === 'string' && v.trim()) out[k] = v.trim().slice(0, MAX);
    }
  }
  const own = ownHosts.map((h) => h.toLowerCase().replace(/^www\./, ''));
  if (out.referrer && own.includes(host(out.referrer))) delete out.referrer;
  out.channel = classifyAttribution(out);
  return out;
}

/** "Google search · /areas/hucknall" style summary for lists. */
export function attributionSummary(a: Record<string, unknown> | null | undefined) {
  const channel = (
    a && typeof a.channel === 'string' && (ATTRIBUTION_CHANNELS as readonly string[]).includes(a.channel)
      ? a.channel
      : classifyAttribution(a)
  ) as AttributionChannel;
  const landing = a && typeof a.landing_path === 'string' ? a.landing_path : null;
  return { channel, label: ATTRIBUTION_CHANNEL_LABELS[channel], landing };
}
