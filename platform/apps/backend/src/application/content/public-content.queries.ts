import { Inject, Injectable } from '@nestjs/common';
import { parseMetric, yearsSince } from '../../domain/statistics/statistic';
import { AppError } from '../../shared/errors/app-error';
import { toPage } from '../../shared/pagination/pagination';
import { PORTS } from '../ports/port.tokens';
import { type CacheStore } from '../ports/cache-store.port';
import { type Clock } from '../ports/clock.port';
import { CONTENT_PORTS } from '../ports/content-port.tokens';
import { type PublicContentReader } from '../ports/public-content-reader.port';

// ---------------------------------------------------------------------------

/** Public read models. Responses are cached by content revision in the presentation layer. */
@Injectable()
export class PublicContentQueries {
  constructor(
    @Inject(CONTENT_PORTS.publicReader) private readonly reader: PublicContentReader,
    @Inject(PORTS.cache) private readonly cache: CacheStore,
    @Inject(PORTS.clock) private readonly clock: Clock,
  ) {}

  services() {
    return this.reader.services();
  }
  async service(slug: string) {
    const s = await this.reader.service(slug);
    if (!s) throw AppError.notFound('Service', slug);
    return s;
  }
  areas() {
    return this.reader.areas();
  }
  async area(slug: string) {
    const a = await this.reader.area(slug);
    if (!a) throw AppError.notFound('Area', slug);
    return a;
  }
  testimonials(featured: boolean) {
    return this.reader.testimonials(featured);
  }
  projects(featured: boolean) {
    return this.reader.projects(featured);
  }
  async project(slug: string) {
    const p = (await this.reader.projects(false)).find((x) => x.slug === slug);
    if (!p) throw AppError.notFound('Project', slug);
    return p;
  }
  async reviews(page: number, pageSize: number, serviceId?: string) {
    const { items, total } = await this.reader.reviews(page, pageSize, serviceId);
    return toPage(items, total, page, pageSize);
  }
  reviewSummary() {
    return this.reader.reviewSummary();
  }
  faqs(q?: string, category?: string) {
    return this.reader.faqs(q, category);
  }

  /** BUSINESS-RULES #19: computed metrics, cached 5 min (they depend on non-content tables). */
  async statistics() {
    const rows = await this.reader.statistics();
    const out = [];
    for (const r of rows) {
      let value = r.value;
      if (r.source === 'computed' && r.metric) {
        const m = parseMetric(r.metric);
        if (m.kind === 'years_since') value = yearsSince(m.year, this.clock.now());
        else {
          const key = `metric:${m.kind}`;
          let cached = await this.cache.get<number | null>(key);
          if (cached === undefined) {
            cached = await this.reader.metric(m.kind);
            await this.cache.set(key, cached, 300);
          }
          value = cached;
        }
      }
      out.push({ key: r.key, label: r.label, value, prefix: r.prefix, suffix: r.suffix, decimals: r.decimals });
    }
    return out;
  }
}
