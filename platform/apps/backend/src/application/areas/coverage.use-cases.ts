import { Inject, Injectable } from '@nestjs/common';
import { CONTENT_PORTS } from '../ports/content-port.tokens';
import { type CoverageStore } from '../ports/coverage-store.port';
import type { UpdateCoverageDto } from '../content/content.dto';

// ---------------------------------------------------------------------------

@Injectable()
export class CoverageUseCases {
  constructor(@Inject(CONTENT_PORTS.coverage) private readonly coverage: CoverageStore) {}
  matrix() {
    return this.coverage.matrix();
  }
  async update(dto: UpdateCoverageDto) {
    const updated = await this.coverage.upsert(
      dto.cells.map((c) => ({
        serviceId: c.serviceId,
        areaId: c.areaId,
        isEnabled: c.isEnabled,
        leadTimeDays: c.leadTimeDays ?? 0,
        surchargeMinor: c.surchargeMinor ?? 0,
        notes: c.notes ?? '',
      })),
    );
    return { updated };
  }
}
