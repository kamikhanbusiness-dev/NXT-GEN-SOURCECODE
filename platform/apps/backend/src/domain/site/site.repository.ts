import type { MenuItem, MenuKey, QuoteEstimator, SiteSettings } from '@nxtgen/shared-types';

export interface Versioned<T> {
  data: T;
  version: number;
  updatedAt: Date;
}

/** Site-wide settings (singleton), navigation menus and the quote estimator (singleton). */
export interface SiteRepository {
  getSettings(): Promise<Versioned<SiteSettings> | null>;
  /** Returns null when `expectedVersion` is stale (someone else saved first). */
  saveSettings(data: SiteSettings, expectedVersion: number): Promise<Versioned<SiteSettings> | null>;
  getMenus(): Promise<Record<MenuKey, Versioned<MenuItem[]>>>;
  saveMenu(key: MenuKey, items: MenuItem[], expectedVersion: number): Promise<Versioned<MenuItem[]> | null>;
  getQuoteEstimator(): Promise<Versioned<QuoteEstimator> | null>;
  /** Returns null when `expectedVersion` is stale. */
  saveQuoteEstimator(data: QuoteEstimator, expectedVersion: number): Promise<Versioned<QuoteEstimator> | null>;
}
