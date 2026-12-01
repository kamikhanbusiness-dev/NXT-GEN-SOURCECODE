export interface CoverageCell {
  serviceId: string;
  areaId: string;
  isEnabled: boolean;
  leadTimeDays: number;
  surchargeMinor: number;
  notes: string;
}

export interface CoverageStore {
  matrix(): Promise<{
    services: { id: string; name: string; status: string }[];
    areas: { id: string; name: string; kind: string; parentId: string | null }[];
    cells: CoverageCell[];
  }>;
  upsert(cells: CoverageCell[]): Promise<number>;
}
