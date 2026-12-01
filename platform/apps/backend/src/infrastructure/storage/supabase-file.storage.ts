import { Inject, Injectable } from '@nestjs/common';
import type { FileStorage } from '../../application/ports/file-storage.port';
import { ENV, type Env } from '../../shared/config/env';
import { AppError } from '../../shared/errors/app-error';

/**
 * Supabase Storage over its REST API (no SDK), authenticated with the service key, which
 * never leaves the server. Clients only ever receive short-lived signed URLs.
 */
@Injectable()
export class SupabaseFileStorage implements FileStorage {
  constructor(@Inject(ENV) private readonly env: Env) {}

  get enabled(): boolean {
    return !!this.env.SUPABASE_URL && !!this.env.SUPABASE_SERVICE_ROLE_KEY;
  }

  private async request(method: string, path: string, body?: unknown): Promise<Response> {
    if (!this.enabled) throw new AppError('INTERNAL', 'File uploads are not configured on this server');
    const key = this.env.SUPABASE_SERVICE_ROLE_KEY!;
    return fetch(`${this.env.SUPABASE_URL}/storage/v1${path}`, {
      method,
      headers: { apikey: key, Authorization: `Bearer ${key}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
      signal: AbortSignal.timeout(10_000),
    });
  }

  private static encode(path: string): string {
    return path.split('/').map(encodeURIComponent).join('/');
  }

  async signedUpload(bucket: string, path: string): Promise<{ uploadUrl: string; token: string }> {
    const res = await this.request('POST', `/object/upload/sign/${bucket}/${SupabaseFileStorage.encode(path)}`);
    if (!res.ok) throw new AppError('INTERNAL', `Could not prepare the upload (${res.status})`);
    const out = (await res.json()) as { url: string; token?: string };
    const url = `${this.env.SUPABASE_URL}/storage/v1${out.url}`;
    return { uploadUrl: url, token: out.token ?? new URL(url).searchParams.get('token') ?? '' };
  }

  async signedDownload(bucket: string, path: string, expiresInSeconds: number): Promise<string> {
    const res = await this.request('POST', `/object/sign/${bucket}/${SupabaseFileStorage.encode(path)}`, {
      expiresIn: expiresInSeconds,
    });
    if (res.status === 404 || res.status === 400) throw AppError.notFound('File');
    if (!res.ok) throw new AppError('INTERNAL', `Could not create a download link (${res.status})`);
    const out = (await res.json()) as { signedURL: string };
    return `${this.env.SUPABASE_URL}/storage/v1${out.signedURL}`;
  }

  async info(bucket: string, path: string): Promise<{ size: number; mime: string } | null> {
    const res = await this.request('GET', `/object/info/${bucket}/${SupabaseFileStorage.encode(path)}`);
    if (!res.ok) return null;
    const out = (await res.json()) as {
      size?: number;
      content_type?: string;
      metadata?: { size?: number; mimetype?: string };
    };
    return { size: out.size ?? out.metadata?.size ?? 0, mime: out.content_type ?? out.metadata?.mimetype ?? '' };
  }

  publicUrl(bucket: string, path: string): string {
    return `${this.env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${SupabaseFileStorage.encode(path)}`;
  }
}
