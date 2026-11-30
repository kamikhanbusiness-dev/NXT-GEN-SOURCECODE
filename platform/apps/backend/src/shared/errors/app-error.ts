import type { ErrorCode } from '@nxtgen/shared-types';

const STATUS: Record<ErrorCode, number> = {
  VALIDATION_FAILED: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  VERSION_CONFLICT: 409,
  DUPLICATE: 409,
  SERVICE_IN_USE: 409,
  PRICING_PERIOD_OVERLAP: 409,
  INVALID_TRANSITION: 422,
  FORM_VERSION_STALE: 409,
  FORM_NOT_PUBLISHED: 404,
  FORM_DEFINITION_INVALID: 422,
  FIELD_KEY_LOCKED: 409,
  SLOT_UNAVAILABLE: 409,
  WITHIN_CUTOFF: 422,
  SPAM_REJECTED: 422,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

/**
 * The single error type that crosses layers. Domain code throws DomainError (no HTTP
 * knowledge); the exception filter maps both to the envelope with the right status.
 */
export class AppError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = 'AppError';
    this.status = STATUS[code];
  }

  static notFound(entity: string, id?: string): AppError {
    return new AppError('NOT_FOUND', id ? `${entity} ${id} not found` : `${entity} not found`);
  }
  static conflict(currentVersion: number, current?: unknown): AppError {
    return new AppError(
      'VERSION_CONFLICT',
      'This record was changed by someone else. Reload to see the latest version.',
      {
        currentVersion,
        current,
      },
    );
  }
}

export const statusFor = (code: ErrorCode): number => STATUS[code];
