/** Site-wide settings, navigation menus and blog posts (WordPress: Settings, Menus, Posts). */
import { z } from 'zod';
import { ICON_NAMES, linkHref, richText, seoSchema } from './blocks';

const trimmed = (max: number, label = 'This field') =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer`);
const required = (max: number, label = 'This field') => trimmed(max, label).min(1, `${label} is required`);
const optionalUrl = (label: string) =>
  z
    .string()
    .trim()
    .url(`${label} must be a full URL (https://…)`)
    .optional()
    .or(z.literal('').transform(() => undefined));

export const UK_PHONE_RE = /^(?:\+44\s?|0)(?:\d\s?){9,10}$/;

/** Turns "0115 000 0000" into "tel:+441150000000" for click-to-call links. */
export function phoneHref(phone: string): string {
  const digits = phone.replace(/[^\d+]/g, '');
  return `tel:${digits.startsWith('0') ? `+44${digits.slice(1)}` : digits}`;
}

/**
 * Marketing copy that lives outside page blocks (quote page hero, header drop-downs, footer, chat).
 * Defaults are the launch copy, so settings saved before this group existed stay valid.
 */
export const DEFAULT_SITE_CONTENT = {
  quotePage: {
    title: 'Your Instant *Air Con* Quote',
    intro:
      'Answer a few quick questions and watch your price update live. It takes about two minutes and there’s no obligation.',
    highlights: [{ icon: 'shield', text: 'Fixed price confirmed after a free survey' }],
    ticker: ['Fast And Easy', 'Fixed Price Guarantee', 'Professional Installations', 'No Obligation Survey'],
  },
  servicesMenu: {
    promos: [
      { title: 'Need a new air con system?', cta: 'Get an instant quote', href: '/get-a-quote' },
      { title: 'Annual service due?', cta: 'Book a service', href: '/contact?enquiry=servicing#enquiry-form' },
      { title: 'System not cooling?', cta: 'Book a repair', href: '/contact?enquiry=repair#enquiry-form' },
    ],
  },
  areasMenu: {
    facts: [
      { icon: 'mapPin', big: '25', small: 'mile radius', text: 'Covering Nottingham & Nottinghamshire' },
      // One value per fact across the site: no survey lead time here (the FAQ owns that), and £0 means no travel
      // surcharge on installations (repairs have a diagnostic call-out fee).
      { icon: 'clock', big: 'Free', small: 'surveys', text: 'Fixed price in writing after the survey' },
      { icon: 'shield', big: '£0', small: 'travel charge', text: 'Same install prices wherever you are' },
    ],
  },
  footer: {
    callTitle: 'Schedule a call',
    // Payment badges and the payment button stay off until the owner confirms how customers can pay.
    payments: [] as PaymentMethod[],
    paymentLink: { enabled: false, label: 'Make a payment', href: '/contact' },
    legalNote: 'Online prices are estimates. Your fixed price is confirmed in writing after a free survey.',
  },
  chat: {
    enabled: true,
    teamName: 'NXTGEN team',
    replyTime: 'Typically replies in minutes',
    greeting: 'Hi there 👋 How can we help you stay comfortable today?',
    quickLinks: [{ label: 'Get an instant quote', href: '/get-a-quote' }],
    showCall: true,
    showWhatsApp: false,
    showCallback: true,
    callbackTitle: 'Or request a callback',
    thanksMessage: 'We’ll call you back shortly.',
  },
  serviceCta: { text: 'Get an instant price online, then book your free, no-obligation survey.' },
} as const;

export const PAYMENT_METHODS = [
  'visa',
  'mastercard',
  'amex',
  'paypal',
  'applepay',
  'googlepay',
  'finance',
  'banktransfer',
] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const siteContentSchema = z.object({
  quotePage: z.object({
    title: required(120, 'Title'),
    intro: trimmed(300, 'Intro'),
    /** Trust points next to the rating. Older settings stored plain text: those get the shield icon. */
    highlights: z
      .array(
        z.union([
          z.object({ icon: z.enum(ICON_NAMES), text: required(60, 'Trust point') }),
          required(60, 'Trust point').transform((text) => ({ icon: 'shield' as const, text })),
        ]),
      )
      .max(4, 'At most 4 trust points'),
    ticker: z.array(required(40, 'Message')).max(8, 'At most 8 messages'),
  }),
  servicesMenu: z.object({
    promos: z
      .array(z.object({ title: required(60, 'Title'), cta: required(30, 'Button'), href: linkHref }))
      .max(3, 'At most 3 cards'),
  }),
  areasMenu: z.object({
    facts: z
      .array(
        z.object({
          icon: z.enum(ICON_NAMES),
          big: required(8, 'Figure'),
          small: required(30, 'Unit'),
          text: required(80, 'Text'),
        }),
      )
      .max(3, 'At most 3 facts'),
  }),
  footer: z.object({
    callTitle: required(60, 'Heading'),
    /** Payment badges under “We accept” (empty hides the section). */
    payments: z.array(z.enum(PAYMENT_METHODS)).max(8),
    /** Button under the payment badges; empty label hides it. */
    paymentLink: z.object({
      enabled: z.boolean().default(true),
      label: trimmed(30, 'Button'),
      href: linkHref.or(z.literal('')),
    }),
    /** Small print at the bottom; {legalName} is replaced from Business details. */
    legalNote: trimmed(400, 'Small print'),
  }),
  /** The floating chat button and its panel. */
  chat: z.object({
    enabled: z.boolean().default(true),
    teamName: trimmed(40, 'Team name').default('NXTGEN team'),
    replyTime: trimmed(60, 'Reply time'),
    greeting: trimmed(200, 'Greeting').default('Hi there 👋 How can we help you stay comfortable today?'),
    quickLinks: z
      .array(z.object({ label: required(40, 'Button'), href: linkHref }))
      .max(4, 'At most 4 buttons')
      .default([{ label: 'Get an instant quote', href: '/get-a-quote' }]),
    showCall: z.boolean().default(true),
    showWhatsApp: z.boolean().default(false),
    showCallback: z.boolean().default(true),
    callbackTitle: trimmed(60, 'Callback heading').default('Or request a callback'),
    thanksMessage: trimmed(120, 'Thank-you message').default('We’ll call you back shortly.'),
  }),
  serviceCta: z.object({ text: required(200, 'Text') }),
});
export type SiteContent = z.infer<typeof siteContentSchema>;

/** Stored content (possibly missing or partial) → complete content. Never throws. */
export function withContentDefaults(raw: unknown): SiteContent {
  const r0 = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const merged: Record<string, unknown> = { ...DEFAULT_SITE_CONTENT };
  for (const [k, v] of Object.entries(r0)) {
    const d = (DEFAULT_SITE_CONTENT as Record<string, unknown>)[k];
    merged[k] =
      d && typeof d === 'object' && !Array.isArray(d) && v && typeof v === 'object' && !Array.isArray(v)
        ? { ...d, ...v }
        : v;
  }
  const r = siteContentSchema.safeParse(merged);
  return r.success ? r.data : (JSON.parse(JSON.stringify(DEFAULT_SITE_CONTENT)) as SiteContent);
}

export const siteSettingsSchema = z.object({
  identity: z.object({
    name: required(80, 'Business name'),
    shortName: required(30, 'Short name'),
    legalName: trimmed(120, 'Legal name'),
    /** Companies House number; shown in the footer with the registered office (required on a limited company's website). */
    companyNumber: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^$|^(?:[A-Z]{2}\d{6}|\d{8})$/, 'Eight characters, e.g. 01234567 or SC123456')
      .default(''),
    registeredOffice: trimmed(200, 'Registered office').default(''),
    tagline: trimmed(160, 'Tagline'),
    logoUrl: optionalUrl('Logo'),
  }),
  contact: z.object({
    phone: required(20, 'Phone').regex(UK_PHONE_RE, 'Enter a UK phone number, e.g. 0115 000 0000'),
    email: z.string().trim().email('Enter a valid email address'),
    whatsapp: optionalUrl('WhatsApp link'),
    address: z.object({
      street: trimmed(120, 'Street'),
      locality: required(80, 'Town / city'),
      region: trimmed(80, 'County'),
      postcode: trimmed(10, 'Postcode').regex(/^$|^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i, 'Enter a valid UK postcode'),
      country: z.string().length(2).default('GB'),
    }),
    /** Hide the street address (e.g. home-based business): only town is shown and used in structured data. */
    hideStreet: z.boolean().default(false),
    geo: z.object({ latitude: z.number().min(-90).max(90), longitude: z.number().min(-180).max(180) }).optional(),
  }),
  hours: z
    .array(
      z.object({
        days: z
          .array(z.enum(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']))
          .min(1, 'Pick at least one day'),
        label: required(40, 'Label'),
        opens: z
          .string()
          .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'HH:MM')
          .optional()
          .or(z.literal('').transform(() => undefined)),
        closes: z
          .string()
          .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'HH:MM')
          .optional()
          .or(z.literal('').transform(() => undefined)),
        note: trimmed(60, 'Note'),
      }),
    )
    .max(7),
  trust: z.object({
    foundedYear: z.number().int().min(1900).max(2100).optional(),
    /** Only shown when enabled AND backed by real reviews (Google policy). */
    showRating: z.boolean().default(false),
    ratingValue: z.number().min(1).max(5).optional(),
    ratingCount: z.number().int().min(0).optional(),
    ratingSource: trimmed(40, 'Rating source'),
    accreditations: z.array(required(60, 'Accreditation')).max(12),
  }),
  social: z.object({
    facebook: optionalUrl('Facebook'),
    instagram: optionalUrl('Instagram'),
    google: optionalUrl('Google Business'),
    linkedin: optionalUrl('LinkedIn'),
    tiktok: optionalUrl('TikTok'),
    youtube: optionalUrl('YouTube'),
  }),
  seo: z.object({
    /** "%s" is replaced by the page title, e.g. "%s | NXTGEN Air Conditioning". */
    titleTemplate: required(80, 'Title template').refine(
      (v) => v.includes('%s'),
      'Must contain %s where the page title goes',
    ),
    defaultDescription: required(170, 'Default description'),
    defaultOgImage: optionalUrl('Default social image'),
    googleSiteVerification: trimmed(100, 'Google verification code'),
    ga4MeasurementId: z
      .string()
      .trim()
      .regex(/^$|^G-[A-Z0-9]{4,12}$/, 'Looks like G-XXXXXXX')
      .default(''),
  }),
  announcement: z.object({
    enabled: z.boolean().default(false),
    text: trimmed(140, 'Announcement'),
    href: linkHref.optional().or(z.literal('').transform(() => undefined)),
  }),
  content: siteContentSchema.default(() => JSON.parse(JSON.stringify(DEFAULT_SITE_CONTENT)) as SiteContent),
});
export type SiteSettings = z.infer<typeof siteSettingsSchema>;

export const menuItemSchema: z.ZodType<MenuItem> = z.lazy(() =>
  z.object({
    label: required(40, 'Menu label'),
    href: linkHref,
    /** Built-in mega menus that list live data instead of fixed children. */
    auto: z.enum(['services', 'areas']).optional(),
    /** Hidden on smaller desktop screens to save space (still in the mobile menu). */
    hideOnNarrow: z.boolean().optional(),
    icon: z.enum(ICON_NAMES).optional(),
    children: z.array(menuItemSchema).max(20).optional(),
  }),
);
export interface MenuItem {
  label: string;
  href: string;
  auto?: 'services' | 'areas';
  hideOnNarrow?: boolean;
  icon?: (typeof ICON_NAMES)[number];
  children?: MenuItem[];
}
/** header = main navigation, topbar = red quick-links bar, footer = footer company links. */
export const MENU_KEYS = ['header', 'topbar', 'footer'] as const;
export type MenuKey = (typeof MENU_KEYS)[number];
export const menuSchema = z.object({ items: z.array(menuItemSchema).max(12, 'At most 12 top-level items') });

export const POST_STATUSES = ['draft', 'scheduled', 'published', 'archived'] as const;
export type PostStatus = (typeof POST_STATUSES)[number];

export const postSchema = z
  .object({
    title: required(160, 'Title'),
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Lowercase words separated by hyphens')
      .max(100),
    excerpt: trimmed(300, 'Excerpt'),
    body: richText(100_000).refine(
      (v) => v.replace(/<[^>]*>/g, '').trim().length >= 50,
      'Write at least a short paragraph (50+ characters)',
    ),
    coverUrl: optionalUrl('Cover image'),
    coverAlt: trimmed(160, 'Cover alt text'),
    category: trimmed(60, 'Category'),
    tags: z.array(required(30, 'Tag')).max(10),
    authorName: trimmed(80, 'Author'),
    seo: seoSchema.default({ noindex: false }),
  })
  .refine((p) => !p.coverUrl || p.coverAlt.length > 0, {
    path: ['coverAlt'],
    message: 'Describe the cover image (alt text) for accessibility and SEO',
  });
export type PostInput = z.infer<typeof postSchema>;

/** Estimated reading time in minutes (≈200 wpm). */
export const readingMinutes = (html: string) =>
  Math.max(
    1,
    Math.round(
      html
        .replace(/<[^>]*>/g, ' ')
        .split(/\s+/)
        .filter(Boolean).length / 200,
    ),
  );
