import createClient, { type Middleware } from 'openapi-fetch';
import type { components, paths } from '@nxtgen/landing-page-contract';
import type { ApiErrorEnvelope, ErrorCode } from '@nxtgen/shared-types';
import type { FieldValues, Path, UseFormSetError } from 'react-hook-form';
import { supabase } from './supabase';

export type Schemas = components['schemas'];

/** Error with the API envelope attached (BUSINESS-RULES #15/#16). */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'NETWORK',
    message: string,
    readonly details?: Record<string, unknown>,
    readonly requestId?: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
  get fields(): Record<string, string[]> {
    return (this.details?.fields as Record<string, string[]>) ?? {};
  }
}

const authMiddleware: Middleware = {
  async onRequest({ request }) {
    const { data } = await supabase.auth.getSession(); // refreshes automatically when near expiry
    if (data.session) request.headers.set('Authorization', `Bearer ${data.session.access_token}`);
    return request;
  },
};

/** Typed client for every endpoint (types generated from the backend's OpenAPI spec). */
export const client = createClient<paths>({ baseUrl: import.meta.env.VITE_API_URL ?? 'http://localhost:4000' });
client.use(authMiddleware);

type Result<T> = { data?: T; error?: unknown; response: Response };

/**
 * Unwraps an openapi-fetch result: returns data or throws ApiError.
 * A 401 triggers one session refresh + retry; if that fails the user is signed out.
 */
export async function call<T>(request: () => Promise<Result<T>>, retried = false): Promise<T> {
  let res: Result<T>;
  try {
    res = await request();
  } catch {
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server. Check your connection and try again.');
  }
  if (res.response.ok) return res.data as T;
  const env = res.error as ApiErrorEnvelope | undefined;
  if (res.response.status === 401 && !retried) {
    const { error } = await supabase.auth.refreshSession();
    if (!error) return call(request, true);
    await supabase.auth.signOut();
  }
  throw new ApiError(
    res.response.status,
    env?.error?.code ?? 'INTERNAL',
    env?.error?.message ?? `Request failed (${res.response.status})`,
    env?.error?.details,
    env?.error?.requestId,
  );
}

/** Raw fetch for binary/CSV downloads with the same auth. */
export async function download(path: string): Promise<Blob> {
  const { data } = await supabase.auth.getSession();
  const res = await fetch(`${import.meta.env.VITE_API_URL}${path}`, {
    headers: { Authorization: `Bearer ${data.session?.access_token ?? ''}` },
  });
  if (!res.ok) throw new ApiError(res.status, 'INTERNAL', 'Download failed');
  return res.blob();
}

/** Maps server field errors onto a react-hook-form instance. Returns true if any were applied. */
export function applyServerErrors<T extends FieldValues>(error: unknown, setError: UseFormSetError<T>): boolean {
  if (!(error instanceof ApiError) || (error.code !== 'VALIDATION_FAILED' && error.code !== 'DUPLICATE')) return false;
  const entries = Object.entries(error.fields);
  for (const [field, messages] of entries) setError(field as Path<T>, { type: 'server', message: messages[0] });
  return entries.length > 0;
}
