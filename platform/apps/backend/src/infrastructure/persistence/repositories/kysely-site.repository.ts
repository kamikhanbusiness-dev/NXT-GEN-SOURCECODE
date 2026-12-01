import { Injectable } from '@nestjs/common';
import { MENU_KEYS, type MenuItem, type MenuKey, type QuoteEstimator, type SiteSettings } from '@nxtgen/shared-types';
import type { SiteRepository, Versioned } from '../../../domain/site/site.repository';
import { Database } from '../database/database';
import { json } from './repository.helpers';

@Injectable()
export class KyselySiteRepository implements SiteRepository {
  constructor(private readonly database: Database) {}

  async getSettings(): Promise<Versioned<SiteSettings> | null> {
    const r = await this.database.db
      .selectFrom('site_settings')
      .select(['data', 'version', 'updated_at'])
      .where('id', '=', 1)
      .executeTakeFirst();
    return r ? { data: r.data as unknown as SiteSettings, version: r.version, updatedAt: r.updated_at } : null;
  }

  async saveSettings(data: SiteSettings, expectedVersion: number): Promise<Versioned<SiteSettings> | null> {
    const r = await this.database.db
      .updateTable('site_settings')
      .set({ data: json(data) })
      .where('id', '=', 1)
      .where('version', '=', expectedVersion)
      .returning(['data', 'version', 'updated_at'])
      .executeTakeFirst();
    return r ? { data: r.data as unknown as SiteSettings, version: r.version, updatedAt: r.updated_at } : null;
  }

  async getMenus(): Promise<Record<MenuKey, Versioned<MenuItem[]>>> {
    const rows = await this.database.db.selectFrom('menus').select(['key', 'items', 'version', 'updated_at']).execute();
    const out = {} as Record<MenuKey, Versioned<MenuItem[]>>;
    for (const key of MENU_KEYS) {
      const r = rows.find((x) => x.key === key);
      out[key] = r
        ? { data: r.items as unknown as MenuItem[], version: r.version, updatedAt: r.updated_at }
        : { data: [], version: 0, updatedAt: new Date(0) };
    }
    return out;
  }

  async saveMenu(key: MenuKey, items: MenuItem[], expectedVersion: number): Promise<Versioned<MenuItem[]> | null> {
    // Version 0 = the menu row doesn't exist yet: create it.
    if (expectedVersion === 0) {
      const r = await this.database.db
        .insertInto('menus')
        .values({ key, items: json(items) })
        .onConflict((oc) => oc.column('key').doNothing())
        .returning(['items', 'version', 'updated_at'])
        .executeTakeFirst();
      return r ? { data: r.items as unknown as MenuItem[], version: r.version, updatedAt: r.updated_at } : null;
    }
    const r = await this.database.db
      .updateTable('menus')
      .set({ items: json(items) })
      .where('key', '=', key)
      .where('version', '=', expectedVersion)
      .returning(['items', 'version', 'updated_at'])
      .executeTakeFirst();
    return r ? { data: r.items as unknown as MenuItem[], version: r.version, updatedAt: r.updated_at } : null;
  }

  async getQuoteEstimator(): Promise<Versioned<QuoteEstimator> | null> {
    const r = await this.database.db
      .selectFrom('quote_estimator')
      .select(['data', 'version', 'updated_at'])
      .where('id', '=', 1)
      .executeTakeFirst();
    return r ? { data: r.data as unknown as QuoteEstimator, version: r.version, updatedAt: r.updated_at } : null;
  }

  async saveQuoteEstimator(data: QuoteEstimator, expectedVersion: number): Promise<Versioned<QuoteEstimator> | null> {
    const r = await this.database.db
      .updateTable('quote_estimator')
      .set({ data: json(data) })
      .where('id', '=', 1)
      .where('version', '=', expectedVersion)
      .returning(['data', 'version', 'updated_at'])
      .executeTakeFirst();
    return r ? { data: r.data as unknown as QuoteEstimator, version: r.version, updatedAt: r.updated_at } : null;
  }
}
