/**
 * Tells the website to drop its cached pages when content changes.
 *
 * The content revision is bumped by DB triggers on every content table, so watching one counter
 * covers every module. Called every 10 s by OutboxWorker; duplicate calls from several replicas are
 * harmless. The first call after boot always notifies: edits made while the API was down (or in its
 * first 10 s) would otherwise wait for the website's cache lifetime. Framework-free so it can be unit tested.
 */
export class LandingRevalidator {
  private lastNotifiedRevision?: number;

  constructor(
    private readonly readRevision: () => Promise<number>,
    private readonly webhookUrl: string,
    private readonly secret: string,
    private readonly warn: (message: string) => void = () => undefined,
  ) {}

  /** Returns true when the website confirmed the purge. Failures are retried on the next call. */
  async notifyIfChanged(): Promise<boolean> {
    const revision = await this.readRevision();
    if (revision === this.lastNotifiedRevision) return false;
    try {
      const res = await fetch(this.webhookUrl, {
        method: 'POST',
        headers: { 'x-revalidate-secret': this.secret, 'content-type': 'application/json' },
        body: JSON.stringify({ revision }),
        signal: AbortSignal.timeout(5000),
      });
      if (!res.ok)
        throw new Error(
          `HTTP ${res.status}${res.status === 401 ? ' (secrets differ: LANDING_REVALIDATE_SECRET vs NXTGEN_REVALIDATE_SECRET)' : ''}`,
        );
      this.lastNotifiedRevision = revision;
      return true;
    } catch (e) {
      this.warn(`landing revalidate webhook failed (will retry): ${(e as Error).message}`);
      return false;
    }
  }
}
