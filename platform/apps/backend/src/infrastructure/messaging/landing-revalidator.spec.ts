import { LandingRevalidator } from './landing-revalidator';

/** Website revalidation webhook: fires when the content revision moves (and once after boot). */
describe('LandingRevalidator', () => {
  let revision: number;
  let fetchMock: jest.Mock;
  let warnings: string[];
  let revalidator: LandingRevalidator;

  beforeEach(() => {
    revision = 10;
    warnings = [];
    fetchMock = jest.fn().mockResolvedValue({ ok: true, status: 200 });
    global.fetch = fetchMock as unknown as typeof fetch;
    revalidator = new LandingRevalidator(
      async () => revision,
      'http://site.test/api/revalidate',
      's3cret-s3cret-s3cret',
      (m) => warnings.push(m),
    );
  });

  it('notifies on the first call after boot, so edits made while the API was down go live', async () => {
    expect(await revalidator.notifyIfChanged()).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('http://site.test/api/revalidate');
    expect((init.headers as Record<string, string>)['x-revalidate-secret']).toBe('s3cret-s3cret-s3cret');
    expect(JSON.parse(init.body as string)).toEqual({ revision: 10 });
  });

  it('stays quiet while the revision is unchanged and fires again when it moves', async () => {
    await revalidator.notifyIfChanged();
    expect(await revalidator.notifyIfChanged()).toBe(false);
    revision = 11;
    expect(await revalidator.notifyIfChanged()).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('retries on the next call when the website is unreachable', async () => {
    fetchMock.mockRejectedValueOnce(new Error('ECONNREFUSED'));
    expect(await revalidator.notifyIfChanged()).toBe(false);
    expect(warnings[0]).toContain('ECONNREFUSED');
    expect(await revalidator.notifyIfChanged()).toBe(true);
  });

  it('names the env vars when the website rejects the secret (401)', async () => {
    fetchMock.mockResolvedValueOnce({ ok: false, status: 401 });
    expect(await revalidator.notifyIfChanged()).toBe(false);
    expect(warnings[0]).toContain('LANDING_REVALIDATE_SECRET');
    expect(await revalidator.notifyIfChanged()).toBe(true);
  });
});
