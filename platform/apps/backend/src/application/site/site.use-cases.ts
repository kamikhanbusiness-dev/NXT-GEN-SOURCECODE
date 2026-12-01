import { Inject, Injectable } from '@nestjs/common';
import type { MenuItem, MenuKey, QuoteEstimator, SiteSettings } from '@nxtgen/shared-types';
import { REPOSITORIES } from '../../domain/shared/repository';
import type { SiteRepository } from '../../domain/site/site.repository';
import { AppError } from '../../shared/errors/app-error';

@Injectable()
export class SiteUseCases {
  constructor(@Inject(REPOSITORIES.site) private readonly site: SiteRepository) {}

  async settings() {
    const s = await this.site.getSettings();
    if (!s) throw AppError.notFound('Site settings');
    return s;
  }

  async saveSettings(data: SiteSettings, version: number) {
    const saved = await this.site.saveSettings(data, version);
    if (!saved) throw AppError.conflict((await this.settings()).version);
    return saved;
  }

  menus() {
    return this.site.getMenus();
  }

  async saveMenu(key: MenuKey, items: MenuItem[], version: number) {
    // Live mega menus (auto) can't also have fixed children: one source of truth per menu.
    items.forEach((item, i) => {
      if (item.auto && item.children?.length) {
        throw new AppError(
          'VALIDATION_FAILED',
          `“${item.label}” lists ${item.auto} automatically, so it can't have its own sub-items`,
          { fields: { [`items.${i}.children`]: ['Remove the sub-items or turn off the automatic list'] } },
        );
      }
      item.children?.forEach((c, j) => {
        if (c.children?.length)
          throw new AppError('VALIDATION_FAILED', 'Menus can be at most two levels deep', {
            fields: { [`items.${i}.children.${j}.children`]: ['Too deep'] },
          });
      });
    });
    const saved = await this.site.saveMenu(key, items, version);
    if (!saved) throw AppError.conflict((await this.site.getMenus())[key].version);
    return saved;
  }

  async quoteEstimator() {
    const q = await this.site.getQuoteEstimator();
    if (!q) throw AppError.notFound('Quote estimator');
    return q;
  }

  async saveQuoteEstimator(data: QuoteEstimator, version: number) {
    const saved = await this.site.saveQuoteEstimator(data, version);
    if (!saved) throw AppError.conflict((await this.quoteEstimator()).version);
    return saved;
  }
}
