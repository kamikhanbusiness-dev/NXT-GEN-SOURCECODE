import { Inject, Injectable } from '@nestjs/common';
import {
  withContentDefaults,
  type MenuItem,
  type PageDocument,
  type QuoteEstimator,
  type SiteSettings,
} from '@nxtgen/shared-types';
import { pagePath } from '../../domain/pages/page';
import type { PageRepository, PublishedPage } from '../../domain/pages/page.repository';
import type { PostRepository } from '../../domain/posts/post.repository';
import { REPOSITORIES } from '../../domain/shared/repository';
import type { SiteRepository } from '../../domain/site/site.repository';
import { AppError } from '../../shared/errors/app-error';
import { toPage } from '../../shared/pagination/pagination';
import { CONTENT_PORTS } from '../ports/content-port.tokens';
import type { PublicContentReader } from '../ports/public-content-reader.port';
import { PreviewTokens } from '../preview/preview-tokens';
import { withReading } from '../posts/post.use-cases';

/** Read side for the website (runs as the `anon` DB role, except signed previews). */
@Injectable()
export class PublicCmsQueries {
  constructor(
    @Inject(REPOSITORIES.pages) private readonly pages: PageRepository,
    @Inject(REPOSITORIES.posts) private readonly postRepo: PostRepository,
    @Inject(REPOSITORIES.site) private readonly site: SiteRepository,
    @Inject(CONTENT_PORTS.publicReader) private readonly reader: PublicContentReader,
    private readonly previews: PreviewTokens,
  ) {}

  /** Prices and options for the website's online quote estimator. */
  async quoteEstimator() {
    const q = await this.site.getQuoteEstimator();
    if (!q) throw AppError.notFound('Quote estimator');
    // Routing (who gets new requests) is internal: never sent to the website.
    const { routing: _routing, ...publicData } = q.data as QuoteEstimator & { routing?: unknown };
    return publicData;
  }

  /** Everything the header and footer need, in one cached call. */
  async layout() {
    const [settings, menus, services, areas] = await Promise.all([
      this.site.getSettings(),
      this.site.getMenus(),
      this.reader.services(),
      this.reader.areas(),
    ]);
    if (!settings) throw AppError.notFound('Site settings');
    return {
      // Settings saved before the `content` group existed get the default copy.
      settings: {
        ...(settings.data as SiteSettings),
        content: withContentDefaults((settings.data as Partial<SiteSettings>).content),
      },
      menus: { header: menus.header.data, topbar: menus.topbar.data, footer: menus.footer.data } as Record<
        string,
        MenuItem[]
      >,
      nav: {
        services: services.map((s) => ({ slug: s.slug, name: s.name, icon: s.icon, summary: s.summary })),
        // Only indexable towns: a noindex page isn't confirmed coverage, so it isn't advertised in the menus.
        areas: areas.filter((a) => a.kind !== 'region' && !a.noindex).map((a) => ({ slug: a.slug, name: a.name })),
      },
    };
  }

  async page(slug: string) {
    const p = await this.pages.findPublished(slug);
    if (!p) throw AppError.notFound('Page', slug);
    return present(p);
  }

  async previewPage(slug: string, token: string | undefined) {
    this.previews.verify(token, 'page', slug);
    const p = await this.pages.findDraft(slug);
    if (!p) throw AppError.notFound('Page', slug);
    return present(p);
  }

  async posts(page: number, pageSize: number, category?: string) {
    const { items, total } = await this.postRepo.listLive({ category, limit: pageSize, offset: (page - 1) * pageSize });
    return toPage(items.map(withReading), total, page, pageSize);
  }

  async post(slug: string) {
    const p = await this.postRepo.findLive(slug);
    if (!p) throw AppError.notFound('Article', slug);
    return withReading(p);
  }

  async previewPost(slug: string, token: string | undefined) {
    this.previews.verify(token, 'post', slug);
    const p = await this.postRepo.findAny(slug);
    if (!p) throw AppError.notFound('Article', slug);
    return withReading(p);
  }

  redirects() {
    return this.reader.redirects();
  }

  /** Every indexable URL with its last change, for sitemap.xml. */
  async sitemap() {
    const [pages, posts, { services, areas }, projects] = await Promise.all([
      this.pages.listPublishedForSitemap(),
      this.postRepo.listLiveForSitemap(),
      this.reader.sitemapRows(),
      this.reader.projects(false),
    ]);
    // lastModified is each row's own edit time: Google ignores lastmod values that change on every fetch.
    return [
      ...pages
        .filter((p) => !p.noindex)
        .map((p) => ({
          path: pagePath(p.slug),
          lastModified: p.updatedAt.toISOString(),
          priority: p.slug === 'home' ? 1 : 0.8,
        })),
      ...services
        .filter((s) => !s.noindex)
        .map((s) => ({ path: `/services/${s.slug}`, lastModified: s.updatedAt, priority: 0.9 })),
      ...areas
        .filter((a) => a.kind !== 'region' && !a.noindex)
        .map((a) => ({ path: `/areas/${a.slug}`, lastModified: a.updatedAt, priority: 0.7 })),
      ...posts
        .filter((p) => !p.noindex)
        .map((p) => ({ path: `/blog/${p.slug}`, lastModified: p.updatedAt.toISOString(), priority: 0.6 })),
      ...projects.map((p) => ({ path: `/our-work/${p.slug}`, lastModified: p.updatedAt, priority: 0.5 })),
    ];
  }
}

function present(p: PublishedPage) {
  const doc = p.doc as PageDocument;
  return {
    slug: p.slug,
    path: pagePath(p.slug),
    title: doc.title,
    seo: doc.seo ?? { noindex: false },
    blocks: (doc.blocks ?? []).filter((b) => !b.hidden),
    publishedAt: p.publishedAt?.toISOString() ?? null,
    updatedAt: p.updatedAt.toISOString(),
  };
}
