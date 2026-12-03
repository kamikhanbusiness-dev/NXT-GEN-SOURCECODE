/**
 * Generates supabase/seed-content.sql from the original static website copy in ./source (moved out of
 * nxt-gen so the website can only render CMS data). The CMS starts with exactly the launch copy, word for word.
 * Page layouts are expressed as block documents and validated against the shared Zod schemas.
 *
 *   pnpm tsx scripts/content/generate-content-seed.ts
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  pageDocumentSchema,
  siteSettingsSchema,
  menuSchema,
  type PageDocument,
  type SiteSettings,
  type MenuItem,
  DEFAULT_QUOTE_FORM,
} from '../../packages/shared-types/src/index';
import { site } from './source/site';
import { areas } from './source/areas';
import { brands, faqs, features, posts, processSteps, services, testimonials } from './source/content';

const ROOT = join(__dirname, '../..');
/** Original site.description was ~187 chars (Google truncates ~160): same message, SEO-length. */
const DEFAULT_DESCRIPTION =
  'F-Gas certified air conditioning installers in Nottingham. Fixed-price installation, servicing and repairs for homes and businesses. Get an instant quote.';
const q = (v: unknown) => `$q$${typeof v === 'string' ? v : JSON.stringify(v)}$q$`;
const p = (...paras: string[]) => paras.map((t) => `<p>${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`).join('');
let n = 0;
const id = (prefix: string) => `${prefix}-${++n}`;

// ---------------------------------------------------------------- settings (from config/site.ts)
const settings: SiteSettings = siteSettingsSchema.parse({
  identity: {
    name: site.name,
    shortName: site.shortName,
    legalName: site.legalName,
    tagline: site.tagline,
    logoUrl: '',
  },
  contact: {
    phone: site.phone,
    email: site.email,
    whatsapp: site.whatsapp,
    address: { ...site.address },
    hideStreet: false,
    geo: { ...site.geo },
  },
  hours: [
    {
      days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
      label: 'Mon – Fri',
      opens: '08:00',
      closes: '18:00',
      note: '',
    },
    { days: ['Saturday'], label: 'Saturday', opens: '09:00', closes: '14:00', note: '' },
    { days: ['Sunday'], label: 'Sunday', opens: '', closes: '', note: 'Emergency call-outs only' },
  ],
  trust: {
    foundedYear: site.foundedYear,
    // The prototype shows a placeholder rating; it stays visible until the client confirms real figures.
    showRating: true,
    ratingValue: site.rating.value,
    ratingCount: site.rating.count,
    ratingSource: site.rating.source,
    accreditations: [...site.accreditations],
  },
  social: { facebook: site.social.facebook, instagram: site.social.instagram, google: site.social.google },
  seo: {
    titleTemplate: `%s | ${site.name}`,
    defaultDescription: DEFAULT_DESCRIPTION,
    defaultOgImage: '',
    googleSiteVerification: '',
    ga4MeasurementId: '',
  },
  announcement: { enabled: false, text: '', href: '' },
});

// ---------------------------------------------------------------- menus (from Header.tsx / Footer.tsx)
const menus: Record<'header' | 'topbar' | 'footer', MenuItem[]> = {
  header: [
    { label: 'About', href: '/about' },
    { label: 'Air Con', href: '/services', auto: 'services' },
    { label: 'Servicing', href: '/services#servicing' },
    { label: 'Commercial', href: '/services#commercial', hideOnNarrow: true },
    { label: 'Service Areas', href: '/areas', auto: 'areas' },
    { label: 'Our Work', href: '/our-work' },
    { label: 'Advice', href: '/blog' },
  ],
  topbar: [
    { label: 'Reviews', href: '/#reviews', icon: 'star' },
    { label: 'Get my price', href: '/get-a-quote' },
    { label: 'Contact us', href: '/contact' },
  ],
  footer: [
    { label: 'Terms & Conditions', href: '/contact' },
    { label: 'Privacy Policy', href: '/contact' },
    { label: 'Cookie Policy', href: '/contact' },
    { label: 'Price Promise', href: '/get-a-quote' },
    { label: 'Areas Covered', href: '/areas' },
  ],
};
for (const items of Object.values(menus)) menuSchema.parse({ items });

// ---------------------------------------------------------------- shared blocks
const featuresBlock = () => ({
  id: id('features'),
  type: 'features' as const,
  hidden: false,
  title: 'Why Nottingham Chooses *NXTGEN*',
  items: features.map((f) => ({ icon: f.icon, title: f.title, text: f.text })),
});
const processBlock = () => ({
  id: id('process'),
  type: 'process' as const,
  hidden: false,
  title: 'From Quote To Cool In *Four Simple Steps*',
  intro: '',
  items: processSteps.map((s) => ({ icon: s.icon, title: s.title, text: s.text })),
});
const ctaBlock = () => ({
  id: id('cta'),
  type: 'cta' as const,
  hidden: false,
  title: 'Ready To Beat The Heat?',
  text: 'Get an instant price online, then book your free, no-obligation survey with our Nottingham team.',
  ctas: [
    { label: 'Get my price', href: '/get-a-quote', variant: 'primary' as const },
    { label: '{phone}', href: '{phoneHref}', variant: 'dark' as const },
  ],
});

// ---------------------------------------------------------------- pages (layouts from app/**/page.tsx)
const pages: Record<string, PageDocument> = {
  home: {
    title: 'Home',
    seo: { title: 'Air Conditioning Nottingham', description: DEFAULT_DESCRIPTION, noindex: false },
    blocks: [
      {
        id: id('hero'),
        type: 'hero',
        hidden: false,
        eyebrow: 'Your trusted air conditioning installation & servicing experts for Nottingham',
        title: 'Trusted Air Conditioning Specialists For Nottingham & Nottinghamshire',
        ctas: [
          { label: 'Get my price', href: '/get-a-quote', variant: 'primary' },
          { label: 'Air conditioning', href: '/services', variant: 'secondary' },
          { label: 'Servicing & repairs', href: '/services#servicing', variant: 'dark' },
        ],
        showRating: true,
        trustLine: 'F-Gas certified engineers',
      },
      {
        id: id('split'),
        type: 'split',
        hidden: false,
        title: 'Air Conditioning Nottingham',
        media: { kind: 'scene', name: 'remote' },
        body: p(
          "With the right air conditioner you control the temperature and air quality in any room. Work, relax and sleep better with filtered air that's cooled — or warmed — exactly how you like it.",
          'We design and install air conditioning for homes and businesses right across Nottingham, from a single bedroom unit to a complete multi-room system.',
          "Wall-mounted, ceiling cassette, ducted or floor-standing — we'll recommend exactly what your building needs.",
        ),
        reverse: false,
        background: 'white',
        showActions: true,
        showAccreditations: false,
      },
      {
        id: id('quiz'),
        type: 'quick_quiz',
        hidden: false,
        badges: ['Fast and easy', 'Fixed price guarantee', 'Professional installations'],
        title: 'How *Large* Is The Room Or Area You Want Air Conditioned?',
        intro: 'Pick a size to start your instant online estimate — it only takes a couple of minutes.',
        options: [
          { size: 'small', label: '6 – 15 m²', detail: 'Small · bedroom, study', icon: 'home' },
          { size: 'medium', label: '16 – 34 m²', detail: 'Medium · living room, loft', icon: 'ruler' },
          { size: 'large', label: '35 – 49 m²', detail: 'Large · open plan, office', icon: 'building' },
        ],
      },
      {
        id: id('split'),
        type: 'split',
        hidden: false,
        title: 'Air Conditioning Installed',
        media: { kind: 'scene', name: 'angled' },
        body: p(
          "Never had air con before? We'll guide you through every option in plain English. We only fit equipment from leading manufacturers, so your system stays reliable year after year.",
          'Every system we install is whisper-quiet, A+++ energy efficient and delivers clean, comfortable airflow — so you can take back control of your indoor climate.',
        ),
        reverse: true,
        background: 'ice',
        showActions: true,
        showAccreditations: false,
      },
      { id: id('brands'), type: 'brands', hidden: false, title: 'The equipment we fit', items: [...brands] },
      {
        id: id('split'),
        type: 'split',
        hidden: false,
        anchor: 'servicing',
        title: 'Air Conditioning Repairs & Servicing',
        media: { kind: 'scene', name: 'service' },
        body: p(
          "We don't just install — we keep your system running at its best with annual servicing, maintenance plans and fast repairs for all major brands.",
          'Blocked filters, refrigerant leaks, fault codes, strange noises or weak airflow? Our engineers diagnose problems quickly and carry common parts, so most faults are fixed first time.',
        ),
        reverse: false,
        background: 'white',
        showActions: true,
        showAccreditations: false,
      },
      featuresBlock(),
      { id: id('stats'), type: 'stats', hidden: false },
      {
        id: id('services'),
        type: 'services',
        hidden: false,
        title: 'Our Air Conditioning *Services*',
        intro: 'Design, installation, servicing and repairs — all delivered by our own certified engineers.',
        featuredOnly: false,
      },
      processBlock(),
      {
        // fixed id (not id()) so adding it didn't renumber the blocks after it
        id: 'projects-home',
        type: 'projects',
        hidden: false,
        title: 'Recent *Installations*',
        intro: 'A few of the systems we have fitted for customers across Nottinghamshire.',
        limit: 6,
        featuredOnly: true,
        showFilters: false,
        showLink: true,
      },
      {
        id: id('reviews'),
        type: 'reviews',
        hidden: false,
        anchor: 'reviews',
        title: 'What Our *Customers* Say',
        intro: 'Rated {rating} out of 5 from {count} reviews on {source}.',
      },
      {
        id: id('faq'),
        type: 'faq',
        hidden: false,
        title: 'Frequently Asked *Questions*',
        intro: "Can't find what you're looking for? Our friendly team is happy to help.",
        category: 'general',
      },
    ],
  },
  services: {
    title: 'Services',
    seo: {
      title: 'Air Conditioning Services Nottingham',
      description:
        'Air conditioning installation, servicing, repairs and maintenance for homes and businesses across Nottingham and Nottinghamshire.',
      noindex: false,
    },
    blocks: [
      {
        id: id('page-hero'),
        type: 'page_hero',
        hidden: false,
        title: 'Air Conditioning *Services* In Nottingham',
        body: p(
          'From design and installation to servicing and emergency repairs, our own F-Gas certified engineers look after homes and businesses right across Nottinghamshire.',
        ),
        media: { kind: 'scene', name: 'remote' },
        tone: 'light',
        showActions: true,
        showServiceChips: true,
      },
      { id: id('service-details'), type: 'service_details', hidden: false },
      featuresBlock(),
      processBlock(),
      ctaBlock(),
    ],
  },
  areas: {
    title: 'Areas Covered',
    seo: {
      title: 'Areas Covered — Air Conditioning Nottinghamshire',
      description:
        'Air conditioning installers covering Nottingham, West Bridgford, Beeston, Arnold, Carlton, Hucknall, Long Eaton, Mansfield and East Derby.',
      noindex: false,
    },
    blocks: [
      {
        id: id('page-hero'),
        type: 'page_hero',
        hidden: false,
        title: 'Areas We *Cover*',
        body: p(
          "We're based in Nottingham and cover the whole of Nottinghamshire plus parts of Derbyshire — the same friendly team and the same fixed prices, wherever you are.",
        ),
        media: { kind: 'map' },
        tone: 'ice',
        showActions: true,
        showServiceChips: false,
      },
      {
        id: id('areas'),
        type: 'areas',
        hidden: false,
        title: 'Towns & Postcodes *We Cover*',
        intro: "Don't see your area? We travel further for commercial projects — just ask.",
        showMap: false,
      },
      {
        id: id('faq'),
        type: 'faq',
        hidden: false,
        title: 'Local *Questions*',
        intro: "Can't find what you're looking for? Our friendly team is happy to help.",
        category: 'areas',
      },
      ctaBlock(),
    ],
  },
  about: {
    title: 'About Us',
    seo: {
      title: 'About Us',
      description: `Meet ${site.name} — a Nottingham family business installing and servicing air conditioning since ${site.foundedYear}.`,
      noindex: false,
    },
    blocks: [
      {
        id: id('page-hero'),
        type: 'page_hero',
        hidden: false,
        title: "NXTGEN: Nottingham's *Air Conditioning* Experts",
        body: p(
          `At ${site.shortName} we bring expert knowledge and a trusted local reputation to every home and business we work with across Nottinghamshire.`,
          'We take pride in outstanding service and workmanship. From your first call to the final commissioning check, we guide you through every step of the process.',
        ),
        media: { kind: 'scene', name: 'van' },
        tone: 'light',
        showActions: true,
        showServiceChips: false,
      },
      { id: id('stats'), type: 'stats', hidden: false },
      {
        id: id('split'),
        type: 'split',
        hidden: false,
        title: 'Built On Recommendations',
        media: { kind: 'scene', name: 'angled' },
        body: p(
          `${site.shortName} started with a simple idea: air conditioning should be easy to buy, properly installed and backed by people who answer the phone.`,
          'Today our team fits everything from single bedroom units to multi-room systems for offices, shops and restaurants — and most of our work still comes from customer recommendations.',
        ),
        reverse: true,
        background: 'ice',
        showActions: false,
        showAccreditations: true,
      },
      featuresBlock(),
      {
        id: id('team'),
        type: 'team',
        hidden: false,
        title: 'Meet The *Team*',
        members: [
          { name: 'Team member', role: 'Founder & Lead Engineer' },
          { name: 'Team member', role: 'Senior Installation Engineer' },
          { name: 'Team member', role: 'Service & Repairs Engineer' },
          { name: 'Team member', role: 'Customer Coordinator' },
        ],
      },
      { id: id('brands'), type: 'brands', hidden: false, title: 'The equipment we fit', items: [...brands] },
      {
        id: id('reviews'),
        type: 'reviews',
        hidden: false,
        title: 'What Our *Customers* Say',
        intro: 'Rated {rating} out of 5 from {count} reviews on {source}.',
      },
      ctaBlock(),
    ],
  },
  contact: {
    title: 'Contact Us',
    seo: {
      title: 'Contact Us',
      description: `Contact ${site.name} for air conditioning installation, servicing or repairs in Nottingham. Call ${site.phone}.`,
      noindex: false,
    },
    blocks: [
      {
        id: id('page-hero'),
        type: 'page_hero',
        hidden: false,
        title: "Let's Talk About *Your Project*",
        body: p(
          "Questions, repairs or a brand-new installation — send us a message and we'll get back to you within one working day.",
        ),
        media: { kind: 'scene', name: 'remote' },
        tone: 'light',
        showActions: false,
        showServiceChips: false,
      },
      {
        id: id('contact'),
        type: 'contact',
        hidden: false,
        title: 'Send us a message',
        intro: 'Fields marked * are required.',
        showForm: true,
        showHours: true,
      },
    ],
  },
  blog: {
    title: 'Advice & Guides',
    seo: {
      title: 'Air Conditioning Advice & Guides',
      description: 'Buying guides, running costs and maintenance tips for air conditioning in UK homes and businesses.',
      noindex: false,
    },
    blocks: [
      {
        id: id('page-hero'),
        type: 'page_hero',
        hidden: false,
        title: 'Advice & *Guides*',
        body: p(
          'Plain-English advice from our engineers on choosing, running and looking after air conditioning in UK homes and businesses.',
        ),
        media: { kind: 'scene', name: 'office' },
        tone: 'light',
        showActions: false,
        showServiceChips: false,
      },
      { id: id('posts'), type: 'posts', hidden: false, title: 'Latest *Articles*', intro: '', limit: 12 },
      ctaBlock(),
    ],
  },
  'our-work': {
    title: 'Our Work',
    seo: {
      title: 'Our Work: Air Conditioning Installations in Nottingham',
      description:
        'Photos of air conditioning we have installed and serviced in homes and businesses across Nottingham and Nottinghamshire.',
      noindex: false,
    },
    blocks: [
      {
        id: 'page-hero-work',
        type: 'page_hero',
        hidden: false,
        title: 'Our *Work*',
        body: p(
          'A look at recent air conditioning installations by our F-Gas certified engineers, in homes, offices and shops across Nottinghamshire. Tidy pipework, neat finishes and systems sized properly for the room.',
        ),
        media: { kind: 'scene', name: 'angled' },
        tone: 'light',
        showActions: true,
        showServiceChips: false,
      },
      {
        id: 'projects-work',
        type: 'projects',
        hidden: false,
        title: 'Recent *Projects*',
        intro: '',
        limit: 48,
        featuredOnly: false,
        showFilters: true,
        showLink: false,
      },
      {
        id: 'cta-work',
        type: 'cta',
        hidden: false,
        title: 'Want Results Like These?',
        text: 'Get an instant price online, then book your free, no-obligation survey with our Nottingham team.',
        ctas: [
          { label: 'Get a quote', href: '/get-a-quote', variant: 'primary' },
          { label: '{phone}', href: '{phoneHref}', variant: 'dark' },
        ],
      },
    ],
  },
  'get-a-quote': {
    title: 'Get a Quote',
    seo: {
      title: 'Get an Instant Air Conditioning Quote',
      description: 'Work out an instant price for air conditioning in your home or business, then book a free survey.',
      noindex: false,
    },
    blocks: [],
  },
};
for (const [slug, doc] of Object.entries(pages)) {
  const r = pageDocumentSchema.safeParse(doc);
  if (!r.success)
    throw new Error(`Page ${slug}: ${r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ')}`);
}

// ---------------------------------------------------------------- SQL
const sceneFor: Record<string, string> = {
  installation: 'angled',
  servicing: 'service',
  repairs: 'outdoor',
  domestic: 'remote',
  commercial: 'office',
};
const sql: string[] = [
  '-- GENERATED by scripts/content/generate-content-seed.ts from nxt-gen static content. Do not edit by hand.',
  '-- Applied after seed.sql. Reproduces the original website exactly as CMS data.',
  '',
  `insert into public.site_settings (id, data) values (1, ${q(settings)}::jsonb) on conflict (id) do update set data = excluded.data;`,
  ...Object.entries(menus).map(
    ([key, items]) =>
      `insert into public.menus (key, items) values (${q(key)}, ${q(items)}::jsonb) on conflict (key) do update set items = excluded.items;`,
  ),
  '',
  ...Object.entries(pages).map(
    ([slug, doc]) =>
      `insert into public.pages (slug, kind, draft, published, published_at) values (${q(slug)}, 'system', ${q(doc)}::jsonb, ${q(doc)}::jsonb, now()) on conflict (slug) where deleted_at is null do update set draft = excluded.draft, published = excluded.published;`,
  ),
  `insert into public.page_revisions (page_id, revision_no, doc, note) select id, 1, published, 'Imported from the original website' from public.pages on conflict do nothing;`,
  '',
  '-- services: original copy, icons and illustrations',
  ...services.map(
    (s, i) =>
      `update public.services set name = ${q(s.title)}, summary = ${q(s.summary)}, description = ${q(s.body)}, benefits = ${q(`{${s.benefits.map((b) => `"${b.replace(/"/g, '\\"')}"`).join(',')}}`)}::text[], icon = ${q(s.icon)}, scene = ${q(sceneFor[s.slug] ?? 'remote')}, sort_order = ${(i + 1) * 10}, is_featured = true where slug = ${q(s.slug)};`,
  ),
  '',
  '-- testimonials',
  'delete from public.testimonials;',
  ...testimonials.map(
    (t, i) =>
      `insert into public.testimonials (author_name, location, author_title, quote, rating, is_featured, is_published, sort_order) values (${q(t.name)}, ${q(t.location)}, ${q(t.job)}, ${q(t.text)}, 5, true, true, ${(i + 1) * 10});`,
  ),
  '',
  '-- FAQs (home = general, areas page = areas)',
  'delete from public.faqs;',
  `insert into public.faq_categories (name, slug, sort_order) values ('Local questions', 'areas', 30) on conflict (slug) where deleted_at is null do nothing;`,
  ...faqs.map(
    (f, i) =>
      `insert into public.faqs (category_id, question, answer, status, sort_order) select id, ${q(f.q)}, ${q(f.a)}, 'published', ${(i + 1) * 10} from public.faq_categories where slug = 'general';`,
  ),
  ...[
    [
      'Do you charge extra for travel outside Nottingham?',
      'No. Every area listed on this page is covered at the same fixed prices, with no travel or call-out surcharge for installations.',
    ],
    [
      "My town isn't listed — can you still help?",
      "Probably! We regularly work up to around 25 miles from Nottingham. Give us a call or request a quote and we'll confirm straight away.",
    ],
    [
      'How quickly can you survey in my area?',
      'Most surveys are booked within 2–5 working days. In peak summer weeks we prioritise vulnerable customers and breakdowns.',
    ],
  ].map(
    ([qq, a], i) =>
      `insert into public.faqs (category_id, question, answer, status, sort_order) select id, ${q(qq)}, ${q(a)}, 'published', ${(i + 1) * 10} from public.faq_categories where slug = 'areas';`,
  ),
  '',
  '-- service areas (all original areas, with drive time + highlights)',
  ...areas.map(
    (a, i) =>
      `insert into public.service_areas (parent_id, kind, name, slug, postcode_prefixes, intro, drive_time, highlights, sort_order) values ('00000000-0000-4000-8000-000000000300', 'zone', ${q(a.name)}, ${q(a.slug)}, ${q(`{${a.postcodes.join(',')}}`)}::text[], ${q(a.intro)}, ${q(a.driveTime)}, ${q(`{${a.highlights.map((h) => `"${h.replace(/"/g, '\\"')}"`).join(',')}}`)}::text[], ${(i + 1) * 10})
  on conflict (slug) where deleted_at is null do update set name = excluded.name, postcode_prefixes = excluded.postcode_prefixes, intro = excluded.intro, drive_time = excluded.drive_time, highlights = excluded.highlights, sort_order = excluded.sort_order, kind = 'zone';`,
  ),
  "insert into public.service_area_coverage (service_id, area_id) select s.id, a.id from public.services s cross join public.service_areas a where a.kind <> 'region' on conflict do nothing;",
  '',
  '-- statistics (the four figures in the stats band)',
  'delete from public.statistics;',
  `insert into public.statistics (key, label, value, prefix, suffix, decimals, source, sort_order) values
  ('years', ${q("Years' experience")}, ${site.yearsExperience}, '', '+', 0, 'manual', 10),
  ('installs', 'Systems installed', 1500, '', '+', 0, 'manual', 20),
  ('rating', ${q(`${site.rating.count} Google reviews`)}, ${site.rating.value}, '', '★', 1, 'manual', 30),
  ('warranty', 'Warranty available', 7, '', ' yrs', 0, 'manual', 40);`,
  '',
  '-- blog: the original article ideas, as drafts to be written (not published: thin pages hurt SEO)',
  ...posts.map((post) => {
    const slug = post.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    return `insert into public.posts (slug, title, excerpt, category, status) values (${q(slug)}, ${q(post.title)}, ${q(post.excerpt)}, ${q(post.tag)}, 'draft') on conflict (slug) where deleted_at is null do nothing;`;
  }),
];
// Quote form contact fields. The estimator row comes from its migration without a "form" section, and
// the app then uses DEFAULT_QUOTE_FORM (already the short contact step). If a form has been saved, set
// its contact fields to match (both email and phone optional = visitor gives either; contactNeedsEither).
sql.push(
  '',
  '-- quote form: short contact step (first name + phone or email + postcode; the rest optional).',
  '-- A fresh estimator has no saved form, so the app defaults (the same settings) apply; a saved form is updated.',
  `update public.quote_estimator set data = jsonb_set(data, '{form,contact}', ${q(DEFAULT_QUOTE_FORM.contact)}::jsonb) where id = 1 and data ? 'form';`,
);
writeFileSync(join(ROOT, 'supabase/seed-content.sql'), `${sql.join('\n')}\n`);
console.log(
  `wrote supabase/seed-content.sql: ${Object.keys(pages).length} pages, ${services.length} services, ${testimonials.length} testimonials, ${faqs.length + 3} FAQs, ${areas.length} areas, ${posts.length} draft posts`,
);
