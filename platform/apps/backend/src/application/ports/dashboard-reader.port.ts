export interface DashboardReader {
  metrics(now: Date): Promise<Record<string, unknown>>;
}
