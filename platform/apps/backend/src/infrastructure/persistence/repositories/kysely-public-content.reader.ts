import { Injectable } from '@nestjs/common';
import { sql } from 'kysely';
import type { PublicContentReader, PublicProjectRow } from '../../../application/ports/public-content-reader.port';
import { Database } from '../database/database';

// ---------------------------------------------------------------------------

const clampPct = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(100, Math.max(0, v)) : 50);
const positiveInt = (v: unknown) => (typeof v === 'number' && Number.isInteger(v) && v > 0 ? v : null);

/** Gallery JSON → clean list (the API validated it on write; this guards against hand-edited rows). */
function projectImages(raw: unknown): PublicProjectRow['images'] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter(
      (i): i is Record<string, unknown> =>
        !!i && typeof i === 'object' && typeof (i as { url?: unknown }).url === 'string',
    )
    .map((i) => ({
      url: i.url as string,
      alt: typeof i.alt === 'string' ? i.alt : '',
      width: positiveInt(i.width),
      height: positiveInt(i.height),
      focalX: clampPct(i.focalX),
      focalY: clampPct(i.focalY),
    }));
}

const money = (v: unknown) => (v === null || v === undefined ? null : Number(v));

/** Public read models. Runs under `SET ROLE anon`, so RLS already hides drafts/hidden/deleted rows. */
@Injectable()
export class KyselyPublicContentReader implements PublicContentReader {
  constructor(private readonly database: Database) {}

  private async pricingFor(serviceIds: string[]) {
    if (serviceIds.length === 0) return [];
    return this.database.db
      .selectFrom('service_pricing')
      .select([
        'service_id',
        'tier_code',
        'name',
        'description',
        'currency',
        'unit',
        'amount_minor',
        'max_amount_minor',
        'features',
        'is_default',
        'sort_order',
      ])
      .where('service_id', 'in', serviceIds)
      .where('effective_from', '<=', new Date())
      .orderBy('sort_order')
      .execute();
  }

  async services() {
    const db = this.database.db;
    const rows = await db
      .selectFrom('services as s')
      .leftJoin('service_categories as c', 'c.id', 's.category_id')
      .select([
        's.id',
        's.slug',
        's.name',
        's.summary',
        's.description',
        's.scene',
        's.icon',
        's.media',
        's.benefits',
        's.is_featured',
        's.sort_order',
        'c.slug as category_slug',
        'c.name as category_name',
      ])
      .orderBy('s.sort_order')
      .execute();
    const prices = await this.pricingFor(rows.map((r) => r.id));
    return rows.map((r) => {
      const tiers = prices.filter((p) => p.service_id === r.id);
      const from = tiers.length ? Math.min(...tiers.map((t) => Number(t.amount_minor))) : null;
      return {
        slug: r.slug,
        name: r.name,
        summary: r.summary,
        description: r.description,
        scene: r.scene,
        icon: r.icon,
        media: r.media,
        benefits: r.benefits,
        isFeatured: r.is_featured,
        category: r.category_slug ? { slug: r.category_slug, name: r.category_name } : null,
        fromPriceMinor: from,
        currency: tiers[0]?.currency ?? 'GBP',
      };
    });
  }

  async service(slug: string) {
    const db = this.database.db;
    const s = await db.selectFrom('services').selectAll().where('slug', '=', slug).executeTakeFirst();
    if (!s) return null;
    const [tiers, discounts, areas, faqs] = await Promise.all([
      this.pricingFor([s.id]),
      db
        .selectFrom('service_discounts')
        .select(['name', 'kind', 'value', 'valid_to', 'pricing_id'])
        .where((eb) => eb.or([eb('service_id', '=', s.id), eb('service_id', 'is', null)]))
        .execute(),
      db
        .selectFrom('service_area_coverage as c')
        .innerJoin('service_areas as a', 'a.id', 'c.area_id')
        .select(['a.slug', 'a.name', 'c.lead_time_days'])
        .where('c.service_id', '=', s.id)
        // Noindex towns aren't confirmed coverage: not listed (or claimed in areaServed) on service pages.
        .where(sql<boolean>`not coalesce((a.seo->>'noindex')::boolean, false)`)
        .orderBy('a.sort_order')
        .execute(),
      db
        .selectFrom('faqs')
        .select(['question', 'answer'])
        .where('service_id', '=', s.id)
        .orderBy('sort_order')
        .execute(),
    ]);
    return {
      slug: s.slug,
      name: s.name,
      summary: s.summary,
      description: s.description,
      icon: s.icon,
      media: s.media,
      benefits: s.benefits,
      seo: s.seo,
      pricing: tiers.map((t) => ({
        tierCode: t.tier_code,
        name: t.name,
        description: t.description,
        currency: t.currency,
        unit: t.unit,
        amountMinor: money(t.amount_minor),
        maxAmountMinor: money(t.max_amount_minor),
        features: t.features,
        isDefault: t.is_default,
      })),
      offers: discounts.map((d) => ({
        name: d.name,
        kind: d.kind,
        value: d.kind === 'fixed' ? Math.round(Number(d.value) * 100) : Number(d.value),
        validTo: d.valid_to,
      })),
      areas: areas.map((a) => ({ slug: a.slug, name: a.name, leadTimeDays: a.lead_time_days })),
      faqs,
    };
  }

  async areas() {
    const rows = await this.database.db
      .selectFrom('service_areas')
      .select(['id', 'parent_id', 'kind', 'name', 'slug', 'postcode_prefixes', 'intro', 'drive_time', 'highlights'])
      .select(sql<boolean>`coalesce((seo->>'noindex')::boolean, false)`.as('noindex'))
      .orderBy('sort_order')
      .execute();
    return rows.map((r) => ({
      id: r.id,
      parentId: r.parent_id,
      kind: r.kind,
      name: r.name,
      slug: r.slug,
      postcodePrefixes: r.postcode_prefixes,
      intro: r.intro,
      driveTime: r.drive_time,
      highlights: r.highlights,
      noindex: r.noindex,
    }));
  }

  async area(slug: string) {
    const db = this.database.db;
    const a = await db.selectFrom('service_areas').selectAll().where('slug', '=', slug).executeTakeFirst();
    if (!a) return null;
    const services = await db
      .selectFrom('service_area_coverage as c')
      .innerJoin('services as s', 's.id', 'c.service_id')
      .select(['s.slug', 's.name', 's.summary', 's.icon', 'c.lead_time_days'])
      .where('c.area_id', '=', a.id)
      .orderBy('s.sort_order')
      .execute();
    return {
      slug: a.slug,
      name: a.name,
      kind: a.kind,
      intro: a.intro,
      postcodePrefixes: a.postcode_prefixes,
      seo: a.seo,
      services: services.map((s) => ({
        slug: s.slug,
        name: s.name,
        summary: s.summary,
        icon: s.icon,
        leadTimeDays: s.lead_time_days,
      })),
    };
  }

  async testimonials(featuredOnly: boolean) {
    let q = this.database.db
      .selectFrom('testimonials')
      .select(['author_name', 'author_title', 'company', 'location', 'avatar_url', 'quote', 'rating', 'is_featured']);
    if (featuredOnly) q = q.where('is_featured', '=', true);
    const rows = await q.orderBy('is_featured', 'desc').orderBy('sort_order').limit(50).execute();
    return rows.map((r) => ({
      authorName: r.author_name,
      authorTitle: r.author_title,
      company: r.company,
      location: r.location,
      avatarUrl: r.avatar_url,
      quote: r.quote,
      rating: r.rating,
      isFeatured: r.is_featured,
    }));
  }

  async projects(featuredOnly: boolean): Promise<PublicProjectRow[]> {
    let q = this.database.db
      .selectFrom('projects as p')
      // services RLS (anon) hides inactive ones, so the join drops links to pages that don't exist.
      .leftJoin('services as s', 's.id', 'p.service_id')
      .select([
        'p.slug',
        'p.title',
        'p.summary',
        'p.description',
        'p.category',
        'p.location',
        'p.system_details',
        'p.completed_on',
        'p.is_featured',
        'p.images',
        'p.area_ids',
        'p.updated_at',
        's.slug as service_slug',
        's.name as service_name',
      ]);
    if (featuredOnly) q = q.where('p.is_featured', '=', true);
    const rows = await q
      .orderBy('p.sort_order')
      .orderBy(sql`p.completed_on desc nulls last`)
      .orderBy('p.created_at', 'desc')
      .limit(100)
      .execute();
    // One lookup for every linked area. Runs as anon, so RLS drops inactive or deleted areas.
    const areaIds = [...new Set(rows.flatMap((r) => r.area_ids ?? []))];
    const areaRows = areaIds.length
      ? await this.database.db
          .selectFrom('service_areas')
          .select(['id', 'slug', 'name'])
          .where('id', 'in', areaIds)
          .execute()
      : [];
    const areaById = new Map(areaRows.map((a) => [a.id, { slug: a.slug, name: a.name }]));
    return rows.map((r) => ({
      slug: r.slug,
      title: r.title,
      summary: r.summary,
      description: r.description,
      category: r.category,
      location: r.location,
      systemDetails: r.system_details,
      completedOn: r.completed_on ? String(r.completed_on).slice(0, 10) : null,
      isFeatured: r.is_featured,
      service: r.service_slug && r.service_name ? { slug: r.service_slug, name: r.service_name } : null,
      areas: (r.area_ids ?? []).flatMap((id) => areaById.get(id) ?? []),
      images: projectImages(r.images),
      updatedAt: new Date(r.updated_at).toISOString(),
    }));
  }

  async reviews(page: number, pageSize: number, serviceId?: string) {
    let q = this.database.db.selectFrom('reviews');
    if (serviceId) q = q.where('service_id', '=', serviceId);
    const [rows, count] = await Promise.all([
      q
        .select(['id', 'author_name', 'author_location', 'rating', 'title', 'body', 'source', 'submitted_at'])
        .orderBy('submitted_at', 'desc')
        .limit(pageSize)
        .offset((page - 1) * pageSize)
        .execute(),
      q.select((eb) => eb.fn.countAll<number>().as('n')).executeTakeFirstOrThrow(),
    ]);
    return {
      items: rows.map((r) => ({
        id: r.id,
        authorName: r.author_name,
        authorLocation: r.author_location,
        rating: r.rating,
        title: r.title,
        body: r.body,
        source: r.source,
        submittedAt: r.submitted_at,
      })),
      total: Number(count.n),
    };
  }

  async reviewSummary() {
    const r = await this.database.db.selectFrom('review_stats').selectAll().executeTakeFirst();
    return {
      count: r?.review_count ?? 0,
      average: r?.average_rating === null || r?.average_rating === undefined ? null : Number(r.average_rating),
      distribution: {
        5: r?.five_star ?? 0,
        4: r?.four_star ?? 0,
        3: r?.three_star ?? 0,
        2: r?.two_star ?? 0,
        1: r?.one_star ?? 0,
      },
    };
  }

  async faqs(q?: string, category?: string) {
    const db = this.database.db;
    const cats = await db.selectFrom('faq_categories').select(['id', 'name', 'slug']).orderBy('sort_order').execute();
    let fq = db.selectFrom('faqs').select(['id', 'category_id', 'question', 'answer']);
    if (q) fq = fq.where(sql<boolean>`search @@ websearch_to_tsquery('english', ${q})`);
    if (category) {
      const c = cats.find((x) => x.slug === category);
      fq = fq.where('category_id', '=', c?.id ?? '00000000-0000-0000-0000-000000000000');
    }
    const faqs = await fq.orderBy('sort_order').limit(200).execute();
    return {
      categories: cats
        .map((c) => ({
          slug: c.slug,
          name: c.name,
          items: faqs
            .filter((f) => f.category_id === c.id)
            .map((f) => ({ id: f.id, question: f.question, answer: f.answer })),
        }))
        .concat(
          faqs.some((f) => !f.category_id)
            ? [
                {
                  slug: 'other',
                  name: 'Other',
                  items: faqs
                    .filter((f) => !f.category_id)
                    .map((f) => ({ id: f.id, question: f.question, answer: f.answer })),
                },
              ]
            : [],
        )
        .filter((c) => c.items.length > 0),
    };
  }

  async statistics() {
    const rows = await this.database.db
      .selectFrom('statistics')
      .select(['key', 'label', 'value', 'prefix', 'suffix', 'decimals', 'source', 'metric'])
      .orderBy('sort_order')
      .execute();
    return rows.map((r) => ({ ...r, value: r.value === null ? null : Number(r.value) }));
  }

  /** Aggregates over tables anon cannot read; executed on the root (nxtgen_api) connection. */
  async metric(kind: 'approved_reviews_count' | 'average_rating' | 'completed_visits'): Promise<number | null> {
    const db = this.database.root;
    switch (kind) {
      case 'approved_reviews_count':
      case 'average_rating': {
        const r = await db.selectFrom('review_stats').selectAll().executeTakeFirst();
        return kind === 'approved_reviews_count'
          ? (r?.review_count ?? 0)
          : r?.average_rating == null
            ? null
            : Number(r.average_rating);
      }
      case 'completed_visits': {
        const r = await db
          .selectFrom('scheduled_visits')
          .select((eb) => eb.fn.countAll<number>().as('n'))
          .where('status', '=', 'done')
          .executeTakeFirstOrThrow();
        return Number(r.n);
      }
    }
  }

  async redirects() {
    const rows = await this.database.db
      .selectFrom('redirects')
      .select(['from_path', 'to_path', 'status_code'])
      .orderBy('from_path')
      .execute();
    return rows.map((r) => ({ from: r.from_path, to: r.to_path, status: r.status_code }));
  }

  async sitemapRows() {
    const db = this.database.db;
    const noindex = sql<boolean>`coalesce((seo->>'noindex')::boolean, false)`.as('noindex');
    const [services, areas] = await Promise.all([
      db.selectFrom('services').select(['slug', 'updated_at', noindex]).orderBy('sort_order').execute(),
      db.selectFrom('service_areas').select(['slug', 'kind', 'updated_at', noindex]).orderBy('sort_order').execute(),
    ]);
    const row = (r: { slug: string; updated_at: Date | string; noindex: boolean }) => ({
      slug: r.slug,
      updatedAt: new Date(r.updated_at).toISOString(),
      noindex: r.noindex,
    });
    return { services: services.map(row), areas: areas.map((r) => ({ ...row(r), kind: r.kind })) };
  }
}
