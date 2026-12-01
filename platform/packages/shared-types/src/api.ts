/** Error envelope, error codes and pagination shapes used by every endpoint. */

export const ERROR_CODES = [
  'VALIDATION_FAILED',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'VERSION_CONFLICT',
  'DUPLICATE',
  'SERVICE_IN_USE',
  'PRICING_PERIOD_OVERLAP',
  'INVALID_TRANSITION',
  'FORM_VERSION_STALE',
  'FORM_NOT_PUBLISHED',
  'FORM_DEFINITION_INVALID',
  'FIELD_KEY_LOCKED',
  'SLOT_UNAVAILABLE',
  'WITHIN_CUTOFF',
  'SPAM_REJECTED',
  'RATE_LIMITED',
  'INTERNAL',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiErrorBody {
  code: ErrorCode;
  message: string;
  /** e.g. { fields: { "email": ["must be an email"] } } or { currentVersion: 4 } */
  details?: Record<string, unknown>;
  requestId?: string;
}
export interface ApiErrorEnvelope {
  error: ApiErrorBody;
}

export interface Page<T> {
  items: T[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}

export interface CursorPage<T> {
  items: T[];
  /** Opaque cursor for the next page, null when exhausted. */
  nextCursor: string | null;
}

export interface BulkResult<TId = string> {
  succeeded: TId[];
  failed: { id: TId; error: ApiErrorBody }[];
}

export type SortDirection = 'asc' | 'desc';
