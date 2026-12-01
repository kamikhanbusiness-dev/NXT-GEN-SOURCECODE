import { SetMetadata, applyDecorators } from '@nestjs/common';
import { ApiBearerAuth, ApiForbiddenResponse, ApiUnauthorizedResponse } from '@nestjs/swagger';
import type { AdminRole } from '@nxtgen/shared-types';

export const IS_PUBLIC = 'nxtgen:public';
export const MIN_ROLE = 'nxtgen:min-role';
export const PUBLIC_CACHE = 'nxtgen:public-cache';

/** Route needs no authentication (landing page endpoints). */
export const Public = () => SetMetadata(IS_PUBLIC, true);

/**
 * Minimum role. Without it, admin GETs need `viewer` and mutations need `editor`.
 * The DB (RLS) enforces the same rule independently.
 */
export const Roles = (role: AdminRole) =>
  applyDecorators(SetMetadata(MIN_ROLE, role), ApiForbiddenResponse({ description: `Requires role ≥ ${role}` }));

/** Admin controller: bearer auth + documented 401/403. */
export const AdminApi = () =>
  applyDecorators(ApiBearerAuth(), ApiUnauthorizedResponse({ description: 'Missing or expired Supabase session' }));

/** Public GET: ETag + Cache-Control + server-side cache keyed by content revision. */
export const PublicCache = (opts: { maxAge?: number; swr?: number } = {}) => SetMetadata(PUBLIC_CACHE, opts);
