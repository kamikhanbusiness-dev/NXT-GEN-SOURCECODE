import { Injectable } from '@nestjs/common';
import type { CoverageCell, CoverageStore } from '../../../application/ports/coverage-store.port';
import { Database } from '../database/database';

// ---------------------------------------------------------------------------

@Injectable()
export class KyselyCoverageStore implements CoverageStore {
  constructor(private readonly database: Database) {}

  async matrix() {
    const db = this.database.db;
    const [services, areas, cells] = await Promise.all([
      db
        .selectFrom('services')
        .select(['id', 'name', 'status'])
        .where('deleted_at', 'is', null)
        .orderBy('sort_order')
        .execute(),
      db
        .selectFrom('service_areas')
        .select(['id', 'name', 'kind', 'parent_id'])
        .where('deleted_at', 'is', null)
        .orderBy('sort_order')
        .execute(),
      db.selectFrom('service_area_coverage').selectAll().execute(),
    ]);
    return {
      services,
      areas: areas.map((a) => ({ id: a.id, name: a.name, kind: a.kind, parentId: a.parent_id })),
      cells: cells.map((c) => ({
        serviceId: c.service_id,
        areaId: c.area_id,
        isEnabled: c.is_enabled,
        leadTimeDays: c.lead_time_days,
        surchargeMinor: Number(c.surcharge_minor),
        notes: c.notes,
      })),
    };
  }

  async upsert(cells: CoverageCell[]): Promise<number> {
    if (cells.length === 0) return 0;
    const r = await this.database.db
      .insertInto('service_area_coverage')
      .values(
        cells.map((c) => ({
          service_id: c.serviceId,
          area_id: c.areaId,
          is_enabled: c.isEnabled,
          lead_time_days: c.leadTimeDays,
          surcharge_minor: c.surchargeMinor,
          notes: c.notes,
        })),
      )
      .onConflict((oc) =>
        oc.columns(['service_id', 'area_id']).doUpdateSet((eb) => ({
          is_enabled: eb.ref('excluded.is_enabled'),
          lead_time_days: eb.ref('excluded.lead_time_days'),
          surcharge_minor: eb.ref('excluded.surcharge_minor'),
          notes: eb.ref('excluded.notes'),
        })),
      )
      .executeTakeFirst();
    return Number(r.numInsertedOrUpdatedRows ?? cells.length);
  }
}
