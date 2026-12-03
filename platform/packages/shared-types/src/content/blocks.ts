/**
 * Website content model: pages are ordered lists of typed blocks (WordPress "Gutenberg"-style).
 *
 * These Zod schemas are the single source of truth used by:
 *  - the API (validates every save/publish),
 *  - the admin portal (forms + inline validation),
 *  - the website (safe parsing; an invalid block is skipped instead of breaking the page).
 *
 * Text conventions for admins:
 *  - Titles may wrap words in *asterisks* to highlight them in the brand red: "Why Nottingham Chooses *NXTGEN*".
 *  - `body` fields are rich text (HTML), sanitised by the API before storage.
 */
import { z } from 'zod';

// ---------------------------------------------------------------- shared vocab (mirrors the website's design system)
export const ICON_NAMES = [
  'phone',
  'mail',
  'check',
  'checkCircle',
  'arrowRight',
  'snowflake',
  'wrench',
  'gauge',
  'shield',
  'star',
  'clock',
  'mapPin',
  'home',
  'building',
  'thermometer',
  'sun',
  'users',
  'calendar',
  'award',
  'leaf',
  'wind',
  'pound',
  'info',
  'sparkles',
  'ruler',
  'server',
  'quote',
  'engineer',
  'trophy',
  'globe',
  'card',
  'briefcase',
  'chat',
] as const;
export const SCENE_NAMES = ['remote', 'angled', 'outdoor', 'service', 'van', 'office'] as const;
export const BACKGROUNDS = ['white', 'ice', 'grey', 'brand', 'navy'] as const;
export const BUTTON_VARIANTS = ['primary', 'secondary', 'dark'] as const;

const trimmed = (max: number, label = 'This field') =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer`);
const required = (max: number, label = 'This field') => trimmed(max, label).min(1, `${label} is required`);

/**
 * Internal path (/services, /get-a-quote?size=small, #faq), absolute http(s) URL, tel:, mailto:, or the
 * token {phoneHref} (the phone number from Site settings, so one change updates every "Call" button).
 * Labels may use {phone}.
 */
export const linkHref = z
  .string()
  .trim()
  .min(1, 'Link is required')
  .max(500)
  .refine(
    (v) =>
      v === '{phoneHref}' ||
      /^\/(?!\/)[^\s]*$/.test(v) ||
      /^#[\w-]+$/.test(v) ||
      /^https?:\/\/[^\s]+$/.test(v) ||
      /^(tel|mailto):[^\s]+$/.test(v),
    'Use a page path like /contact, a full https:// URL, tel:, mailto: or {phoneHref}',
  );

export const ctaSchema = z.object({
  label: required(40, 'Button label'),
  href: linkHref,
  variant: z.enum(BUTTON_VARIANTS).default('primary'),
});
export type Cta = z.infer<typeof ctaSchema>;

/** Picture for a block: one of the built-in illustrations, or an uploaded image (alt text required for SEO/a11y). */
export const mediaSchema = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('scene'), name: z.enum(SCENE_NAMES) }),
  /** The illustrated coverage map of service areas. */
  z.object({ kind: z.literal('map') }),
  /**
   * An illustration from the website's library (apps/website/public/illustrations, e.g. unDraw artwork
   * recoloured to the brand). `name` is the file name without .svg; see manifest.json there.
   */
  z.object({
    kind: z.literal('illustration'),
    name: z
      .string()
      .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Choose an illustration')
      .max(80),
    alt: trimmed(160, 'Alt text'),
  }),
  z.object({
    kind: z.literal('image'),
    url: z.string().url('Choose an image'),
    alt: required(160, 'Alt text'),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
  }),
]);
export type BlockMedia = z.infer<typeof mediaSchema>;

/** Sanitised HTML from the rich-text editor. Length-limited; the API strips anything not on the allow-list. */
export const richText = (max = 20_000) => z.string().max(max, 'Text is too long');

const anchorId = z
  .string()
  .trim()
  .regex(/^[a-z][a-z0-9-]*$/, 'Lowercase letters, digits and hyphens, starting with a letter')
  .max(40)
  .optional()
  .or(z.literal('').transform(() => undefined));

// ---------------------------------------------------------------- block definitions
const base = { id: z.string().min(1).max(40), hidden: z.boolean().default(false), anchor: anchorId };

export const heroBlock = z.object({
  ...base,
  type: z.literal('hero'),
  eyebrow: trimmed(160),
  title: required(160, 'Headline'),
  ctas: z.array(ctaSchema).max(3, 'At most 3 buttons'),
  showRating: z.boolean().default(true),
  trustLine: trimmed(80),
});

export const pageHeroBlock = z.object({
  ...base,
  type: z.literal('page_hero'),
  title: required(160, 'Title'),
  body: richText(4000),
  media: mediaSchema.optional(),
  tone: z.enum(['light', 'ice']).default('light'),
  /** "Get a quote" + "Speak to our experts" buttons. */
  showActions: z.boolean().default(true),
  /** Quick links to each service section (services page). */
  showServiceChips: z.boolean().default(false),
});

/** Every active service as an alternating text/illustration section with benefits and "from" price. */
export const serviceDetailsBlock = z.object({
  ...base,
  type: z.literal('service_details'),
});

export const splitBlock = z.object({
  ...base,
  type: z.literal('split'),
  title: required(160, 'Title'),
  body: richText(),
  media: mediaSchema,
  reverse: z.boolean().default(false),
  background: z.enum(BACKGROUNDS).default('white'),
  showActions: z.boolean().default(true),
  showAccreditations: z.boolean().default(false),
});

export const quickQuizBlock = z.object({
  ...base,
  type: z.literal('quick_quiz'),
  badges: z.array(required(40, 'Badge')).max(4),
  title: required(160, 'Title'),
  intro: trimmed(300),
  options: z
    .array(
      z.object({
        size: z.enum(['small', 'medium', 'large']),
        label: required(40, 'Label'),
        detail: trimmed(80),
        icon: z.enum(ICON_NAMES),
      }),
    )
    .min(1)
    .max(3),
});

const iconItem = z.object({ icon: z.enum(ICON_NAMES), title: required(80, 'Title'), text: required(300, 'Text') });

export const featuresBlock = z.object({
  ...base,
  type: z.literal('features'),
  title: required(160, 'Title'),
  items: z.array(iconItem).min(1, 'Add at least one feature').max(12),
});

export const processBlock = z.object({
  ...base,
  type: z.literal('process'),
  title: required(160, 'Title'),
  intro: trimmed(300),
  items: z.array(iconItem).min(1, 'Add at least one step').max(8),
});

export const statsBlock = z.object({
  ...base,
  type: z.literal('stats'),
  /** Figures come from Statistics; this block only places them on the page. */
});

export const servicesBlock = z.object({
  ...base,
  type: z.literal('services'),
  title: required(160, 'Title'),
  intro: trimmed(300),
  featuredOnly: z.boolean().default(false),
});

export const reviewsBlock = z.object({
  ...base,
  type: z.literal('reviews'),
  title: required(160, 'Title'),
  /** Shown under the title; {rating}, {count} and {source} are replaced from Site settings. */
  intro: trimmed(300),
});

export const faqBlock = z.object({
  ...base,
  type: z.literal('faq'),
  title: required(160, 'Title'),
  intro: trimmed(300),
  /** Limit to one FAQ category (slug); empty = all published FAQs. */
  category: trimmed(80).optional(),
});

export const brandsBlock = z.object({
  ...base,
  type: z.literal('brands'),
  title: required(160, 'Title'),
  items: z.array(required(40, 'Brand')).min(1).max(20),
});

export const teamBlock = z.object({
  ...base,
  type: z.literal('team'),
  title: required(160, 'Title'),
  members: z
    .array(z.object({ name: required(80, 'Name'), role: required(80, 'Role'), photo: mediaSchema.optional() }))
    .min(1)
    .max(24),
});

export const ctaBlock = z.object({
  ...base,
  type: z.literal('cta'),
  title: required(160, 'Title'),
  text: trimmed(300),
  ctas: z.array(ctaSchema).min(1).max(2),
});

export const richTextBlock = z.object({
  ...base,
  type: z.literal('rich_text'),
  title: trimmed(160),
  body: richText().refine((v) => v.replace(/<[^>]*>/g, '').trim().length > 0, 'Write some content'),
});

export const areasBlock = z.object({
  ...base,
  type: z.literal('areas'),
  title: required(160, 'Title'),
  intro: trimmed(300),
  showMap: z.boolean().default(true),
});

export const contactBlock = z.object({
  ...base,
  type: z.literal('contact'),
  title: required(160, 'Title'),
  intro: trimmed(300),
  showForm: z.boolean().default(true),
  showHours: z.boolean().default(true),
});

export const postsBlock = z.object({
  ...base,
  type: z.literal('posts'),
  title: required(160, 'Title'),
  intro: trimmed(300),
  limit: z.number().int().min(1).max(24).default(6),
});

export const projectsBlock = z.object({
  ...base,
  type: z.literal('projects'),
  title: required(160, 'Title'),
  intro: trimmed(300),
  /** Photos come from Website → Our work; this block only places them on the page. */
  limit: z.number().int().min(1).max(48).default(6),
  featuredOnly: z.boolean().default(false),
  /** Category chips above the grid (All · Home · Office …) */
  showFilters: z.boolean().default(false),
  /** "See all our work" button to /our-work */
  showLink: z.boolean().default(true),
});

export const blockSchema = z.discriminatedUnion('type', [
  heroBlock,
  pageHeroBlock,
  serviceDetailsBlock,
  splitBlock,
  quickQuizBlock,
  featuresBlock,
  processBlock,
  statsBlock,
  servicesBlock,
  reviewsBlock,
  faqBlock,
  brandsBlock,
  teamBlock,
  ctaBlock,
  richTextBlock,
  areasBlock,
  contactBlock,
  postsBlock,
  projectsBlock,
]);
export type Block = z.infer<typeof blockSchema>;
export type BlockType = Block['type'];
export const BLOCK_TYPES = blockSchema.options.map((o) => o.shape.type.value) as BlockType[];

// ---------------------------------------------------------------- SEO
export const seoSchema = z.object({
  /** Shown in Google results and the browser tab. 50–60 characters is ideal. */
  title: trimmed(70, 'SEO title').optional(),
  /** Shown under the title in Google. 120–160 characters is ideal. */
  description: trimmed(170, 'Meta description').optional(),
  /** Social sharing image (1200×630). */
  ogImage: z
    .string()
    .url()
    .optional()
    .or(z.literal('').transform(() => undefined)),
  /** Leave empty to use this page's own URL. */
  canonical: z
    .string()
    .url()
    .optional()
    .or(z.literal('').transform(() => undefined)),
  noindex: z.boolean().default(false),
});
export type Seo = z.infer<typeof seoSchema>;

// ---------------------------------------------------------------- page document
export const pageDocumentSchema = z
  .object({
    title: required(120, 'Page title'),
    seo: seoSchema.default({ noindex: false }),
    blocks: z.array(blockSchema).max(40, 'A page can have at most 40 blocks'),
  })
  .superRefine((doc, ctx) => {
    const ids = new Set<string>();
    const anchors = new Set<string>();
    doc.blocks.forEach((b, i) => {
      if (ids.has(b.id)) ctx.addIssue({ code: 'custom', path: ['blocks', i, 'id'], message: 'Duplicate block id' });
      ids.add(b.id);
      if (b.anchor) {
        if (anchors.has(b.anchor))
          ctx.addIssue({ code: 'custom', path: ['blocks', i, 'anchor'], message: `Anchor #${b.anchor} is used twice` });
        anchors.add(b.anchor);
      }
    });
    const heroes = doc.blocks.filter((b) => !b.hidden && (b.type === 'hero' || b.type === 'page_hero')).length;
    if (heroes > 1)
      ctx.addIssue({
        code: 'custom',
        path: ['blocks'],
        message: 'A page can show only one hero (it holds the page’s main heading, H1)',
      });
  });
export type PageDocument = z.infer<typeof pageDocumentSchema>;

/** Parses a stored document for rendering: drops invalid blocks instead of failing the whole page. */
export function parsePageForRender(raw: unknown): {
  doc: PageDocument | null;
  skipped: { index: number; type: unknown; issues: string[] }[];
} {
  if (!raw || typeof raw !== 'object') return { doc: null, skipped: [] };
  const r = raw as { title?: unknown; seo?: unknown; blocks?: unknown };
  const skipped: { index: number; type: unknown; issues: string[] }[] = [];
  const blocks: Block[] = [];
  (Array.isArray(r.blocks) ? r.blocks : []).forEach((b, index) => {
    const parsed = blockSchema.safeParse(b);
    if (parsed.success) blocks.push(parsed.data);
    else
      skipped.push({
        index,
        type: (b as { type?: unknown })?.type,
        issues: parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`),
      });
  });
  const seo = seoSchema.safeParse(r.seo ?? {});
  return {
    doc: {
      title: typeof r.title === 'string' ? r.title : '',
      seo: seo.success ? seo.data : { noindex: false },
      blocks,
    },
    skipped,
  };
}

/** `*word*` → highlighted. Returns segments so each renderer decides the markup (no HTML injection). */
export function splitEmphasis(text: string): { text: string; em: boolean }[] {
  const out: { text: string; em: boolean }[] = [];
  const re = /\*([^*]+)\*/g;
  let last = 0;
  for (let m = re.exec(text); m; m = re.exec(text)) {
    if (m.index > last) out.push({ text: text.slice(last, m.index), em: false });
    out.push({ text: m[1]!, em: true });
    last = m.index + m[0].length;
  }
  if (last < text.length) out.push({ text: text.slice(last), em: false });
  return out;
}
export const stripEmphasis = (text: string) => text.replace(/\*([^*]+)\*/g, '$1');
