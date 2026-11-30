import { sql } from 'kysely';
import type { Insertable, Selectable } from 'kysely';
import type { DB } from '../database/db.types';
import { Injectable } from '@nestjs/common';
import type { Versioned } from '../../../domain/shared/repository';
import type {
  PriceHistoryEntry,
  PricingRepository,
  TierWrite,
  DiscountWrite,
} from '../../../domain/services/pricing.repository';
import type { Discount, PricingTier } from '../../../domain/services/pricing';
import { Database } from '../database/database';
import { defined, versionedUpdate } from './repository.helpers';

// ---------------------------------------------------------------------------

const toTier = (r: Selectable<DB['service_pricing']>): PricingTier => ({
  id: r.id,
  serviceId: r.service_id,
  tierCode: r.tier_code,
  name: r.name,
  description: r.description,
  currency: r.currency,
  unit: r.unit,
  amountMinor: Number(r.amount_minor),
  maxAmountMinor: r.max_amount_minor === null ? null : Number(r.max_amount_minor),
  minQuantity: Number(r.min_quantity),
  features: r.features ?? [],
  isDefault: r.is_default,
  isActive: r.is_active,
  sortOrder: r.sort_order,
  effectiveFrom: r.effective_from,
  effectiveTo: r.effective_to,
  version: r.version,
});

const tierColumns = (d: TierWrite & { deletedAt?: Date }) =>
  defined({
    tier_code: d.tierCode,
    name: d.name,
    description: d.description,
    currency: d.currency,
    unit: d.unit,
    amount_minor: d.amountMinor,
    max_amount_minor: d.maxAmountMinor,
    min_quantity: d.minQuantity,
    features: d.features,
    is_default: d.isDefault,
    is_active: d.isActive,
    sort_order: d.sortOrder,
    effective_from: d.effectiveFrom,
    effective_to: d.effectiveTo,
    deleted_at: d.deletedAt,
  });

/** DB stores fixed discounts in major units (admin-friendly); the domain works in minor units. */
const toDiscount = (r: Selectable<DB['service_discounts']>): Discount => ({
  id: r.id,
  serviceId: r.service_id,
  pricingId: r.pricing_id,
  name: r.name,
  code: r.code,
  kind: r.kind as Discount['kind'],
  value: r.kind === 'fixed' ? Math.round(Number(r.value) * 100) : Number(r.value),
  validFrom: r.valid_from,
  validTo: r.valid_to,
  priority: r.priority,
  stackable: r.stackable,
  isActive: r.is_active,
});

const discountColumns = (d: DiscountWrite & { deletedAt?: Date }) =>
  defined({
    service_id: d.serviceId,
    pricing_id: d.pricingId,
    name: d.name,
    code: d.code,
    kind: d.kind,
    value: d.value === undefined ? undefined : d.kind === 'fixed' ? d.value / 100 : d.value,
    valid_from: d.validFrom,
    valid_to: d.validTo,
    priority: d.priority,
    stackable: d.stackable,
    is_active: d.isActive,
    deleted_at: d.deletedAt,
  });

@Injectable()
export class KyselyPricingRepository implements PricingRepository {
  constructor(private readonly database: Database) {}

  async listTiers(serviceId: string, opts: { includeEnded?: boolean } = {}): Promise<PricingTier[]> {
    let q = this.database.db
      .selectFrom('service_pricing')
      .selectAll()
      .where('service_id', '=', serviceId)
      .where('deleted_at', 'is', null);
    if (!opts.includeEnded)
      q = q.where((eb) => eb.or([eb('effective_to', 'is', null), eb('effective_to', '>', new Date())]));
    const rows = await q.orderBy('sort_order').orderBy('effective_from').execute();
    return rows.map(toTier);
  }

  async findTier(id: string): Promise<PricingTier | null> {
    const row = await this.database.db
      .selectFrom('service_pricing')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row ? toTier(row) : null;
  }

  async createTier(
    serviceId: string,
    data: TierWrite & Pick<PricingTier, 'tierCode' | 'name' | 'amountMinor'>,
  ): Promise<PricingTier> {
    const row = await this.database.db
      .insertInto('service_pricing')
      .values({ service_id: serviceId, ...tierColumns(data) } as Insertable<DB['service_pricing']>)
      .returningAll()
      .executeTakeFirstOrThrow();
    return toTier(row);
  }

  updateTier(
    id: string,
    expectedVersion: number,
    patch: TierWrite & { deletedAt?: Date },
  ): Promise<Versioned<PricingTier>> {
    return versionedUpdate(this.database.db, 'service_pricing', id, expectedVersion, tierColumns(patch), toTier);
  }

  async history(pricingId: string): Promise<PriceHistoryEntry[]> {
    const rows = await this.database.db
      .selectFrom('service_price_history')
      .selectAll()
      .where('pricing_id', '=', pricingId)
      .orderBy('changed_at', 'desc')
      .limit(200)
      .execute();
    return rows.map((r) => ({
      changedAt: r.changed_at,
      changedBy: r.changed_by,
      oldAmountMinor: r.old_amount_minor,
      newAmountMinor: r.new_amount_minor,
      effectiveFrom: r.effective_from,
      effectiveTo: r.effective_to,
    }));
  }

  async listDiscounts(filter: { serviceId?: string; includeExpired?: boolean; now: Date }): Promise<Discount[]> {
    let q = this.database.db.selectFrom('service_discounts').selectAll().where('deleted_at', 'is', null);
    if (filter.serviceId)
      q = q.where((eb) => eb.or([eb('service_id', '=', filter.serviceId!), eb('service_id', 'is', null)]));
    if (!filter.includeExpired)
      q = q.where((eb) => eb.or([eb('valid_to', 'is', null), eb('valid_to', '>', filter.now)]));
    return (await q.orderBy('valid_from', 'desc').execute()).map(toDiscount);
  }

  async findDiscount(id: string): Promise<Discount | null> {
    const row = await this.database.db
      .selectFrom('service_discounts')
      .selectAll()
      .where('id', '=', id)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row ? toDiscount(row) : null;
  }

  async createDiscount(
    data: DiscountWrite & Pick<Discount, 'name' | 'kind' | 'value' | 'validFrom'>,
  ): Promise<Discount> {
    const row = await this.database.db
      .insertInto('service_discounts')
      .values(discountColumns(data) as Insertable<DB['service_discounts']>)
      .returningAll()
      .executeTakeFirstOrThrow();
    return toDiscount(row);
  }

  async updateDiscount(id: string, patch: DiscountWrite & { deletedAt?: Date }): Promise<Discount | null> {
    const current = await this.findDiscount(id);
    if (!current) return null;
    const row = await this.database.db
      .updateTable('service_discounts')
      .set(discountColumns({ ...patch, kind: patch.kind ?? current.kind }))
      .where('id', '=', id)
      .returningAll()
      .executeTakeFirst();
    return row ? toDiscount(row) : null;
  }

  async pricingContext(serviceIds: string[], at: Date): Promise<{ tiers: PricingTier[]; discounts: Discount[] }> {
    if (serviceIds.length === 0) return { tiers: [], discounts: [] };
    const db = this.database.db;
    const [tiers, discounts] = await Promise.all([
      db
        .selectFrom('service_pricing')
        .selectAll()
        .where('service_id', 'in', serviceIds)
        .where('deleted_at', 'is', null)
        .where('is_active', '=', true)
        .where('effective_from', '<=', at)
        .where((eb) => eb.or([eb('effective_to', 'is', null), eb('effective_to', '>', at)]))
        .execute(),
      db
        .selectFrom('service_discounts')
        .selectAll()
        .where('deleted_at', 'is', null)
        .where('is_active', '=', true)
        .where('valid_from', '<=', at)
        .where((eb) => eb.or([eb('valid_to', 'is', null), eb('valid_to', '>', at)]))
        .where((eb) => eb.or([eb('service_id', 'in', serviceIds), eb('service_id', 'is', null)]))
        .execute(),
    ]);
    return { tiers: tiers.map(toTier), discounts: discounts.map(toDiscount) };
  }

  async coverageSurcharge(serviceId: string, areaId: string) {
    const row = await this.database.db
      .selectFrom('service_area_coverage')
      .select(['is_enabled', 'surcharge_minor'])
      .where('service_id', '=', serviceId)
      .where('area_id', '=', areaId)
      .executeTakeFirst();
    return row ? { isEnabled: row.is_enabled, surchargeMinor: Number(row.surcharge_minor) } : null;
  }

  async findAreaForPostcode(postcode: string): Promise<{ id: string; name: string } | null> {
    const outward = postcode.toUpperCase().replace(/\s+/g, ' ').trim().split(' ')[0] ?? '';
    if (!/^[A-Z]{1,2}[0-9][A-Z0-9]?$/.test(outward)) return null;
    const { rows } = await sql<{ id: string; name: string }>`
      select a.id, a.name
        from service_areas a, unnest(a.postcode_prefixes) as p(prefix)
       where a.is_active and a.deleted_at is null
         and (p.prefix = ${outward} or (p.prefix ~ '^[A-Z]{1,2}$' and ${outward} ~ ('^' || p.prefix || '[0-9]')))
       order by length(p.prefix) desc, a.kind desc
       limit 1`.execute(this.database.db);
    return rows[0] ?? null;
  }

  async findServiceRef(idOrSlug: string): Promise<{ id: string; name: string; status: string } | null> {
    const isUuid = /^[0-9a-f-]{36}$/i.test(idOrSlug);
    const row = await this.database.db
      .selectFrom('services')
      .select(['id', 'name', 'status'])
      .where(isUuid ? 'id' : 'slug', '=', idOrSlug)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    return row ?? null;
  }
}
