import { Catch, HttpException, HttpStatus, Logger, type ArgumentsHost, type ExceptionFilter } from '@nestjs/common';
import { ThrottlerException } from '@nestjs/throttler';
import type { Response } from 'express';
import type { ApiErrorEnvelope, ErrorCode } from '@nxtgen/shared-types';
import { DomainError } from '../../../domain/shared/domain-error';
import { RequestContextStore } from '../../../shared/context/request-context';
import { AppError, statusFor } from '../../../shared/errors/app-error';

/** Postgres error → API error. Constraint names map to friendly, specific codes. */
type PgError = { code: string; constraint?: string; column?: string; detail?: string; hint?: string; message: string };
const isPgError = (e: unknown): e is PgError =>
  !!e &&
  typeof e === 'object' &&
  typeof (e as { code?: unknown }).code === 'string' &&
  typeof (e as { message?: unknown }).message === 'string';

const toCamel = (s: string) => s.replace(/_([a-z])/g, (_, c: string) => c.toUpperCase());

function fromPg(e: {
  code?: string;
  constraint?: string;
  column?: string;
  detail?: string;
  hint?: string;
  message: string;
}): AppError | null {
  switch (e.code) {
    case '23505':
      if (e.constraint === 'appointments_one_active_per_quotation')
        return new AppError(
          'INVALID_TRANSITION',
          'This quotation already has a booked job. Reschedule that one instead.',
        );
      return new AppError('DUPLICATE', 'A record with these details already exists', { constraint: e.constraint });
    case '23P01':
      if (e.constraint === 'service_pricing_no_overlap') {
        return new AppError(
          'PRICING_PERIOD_OVERLAP',
          'Another price for this tier is already in effect for part of that period. End it first or schedule a change.',
        );
      }
      if (e.constraint === 'slots_no_overlap')
        return new AppError('SLOT_UNAVAILABLE', 'That time overlaps an existing slot for this team');
      return new AppError('DUPLICATE', 'Overlaps an existing record', { constraint: e.constraint });
    case '23503':
      return new AppError('VALIDATION_FAILED', 'A referenced record does not exist', { constraint: e.constraint });
    case '23502':
      return new AppError('VALIDATION_FAILED', 'A required value is missing', {
        fields: e.column ? { [toCamel(e.column)]: ['Required'] } : undefined,
      });
    case '23514':
      return new AppError('VALIDATION_FAILED', 'The values break a data rule', { constraint: e.constraint });
    case '42501':
      return new AppError('FORBIDDEN', 'You do not have permission to do that');
    case 'P0001':
      if (e.hint === 'FIELD_KEY_LOCKED') return new AppError('FIELD_KEY_LOCKED', e.message);
      if (e.hint === 'IMMUTABLE_RECORD') return new AppError('FORBIDDEN', 'Published versions cannot be changed');
      // Sales pipeline guards (migration 20261201000011): the message is written for staff.
      if (e.hint === 'PIPELINE_RULE') return new AppError('INVALID_TRANSITION', e.message);
      return null;
    case '22P02':
      return new AppError('VALIDATION_FAILED', 'Invalid identifier or value format');
    case '57014':
      return new AppError('INTERNAL', 'The request took too long. Please try again.');
    default:
      return null;
  }
}

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly log = new Logger('Error');

  catch(exception: unknown, host: ArgumentsHost): void {
    const res = host.switchToHttp().getResponse<Response>();
    const requestId = RequestContextStore.get()?.requestId;
    let status: number = HttpStatus.INTERNAL_SERVER_ERROR;
    let code: ErrorCode = 'INTERNAL';
    let message = 'Something went wrong. Please try again.';
    let details: Record<string, unknown> | undefined;

    const mapped =
      exception instanceof AppError
        ? exception
        : exception instanceof DomainError
          ? new AppError(exception.code, exception.message, exception.details)
          : isPgError(exception)
            ? fromPg(exception)
            : null;

    if (mapped) {
      status = mapped.status;
      code = mapped.code;
      message = mapped.message;
      details = mapped.details;
    } else if (exception instanceof ThrottlerException) {
      status = statusFor('RATE_LIMITED');
      code = 'RATE_LIMITED';
      message = 'Too many requests. Please wait a moment and try again.';
    } else if (exception instanceof HttpException) {
      status = exception.getStatus();
      const byStatus: Record<number, ErrorCode> = {
        400: 'VALIDATION_FAILED',
        401: 'UNAUTHENTICATED',
        403: 'FORBIDDEN',
        404: 'NOT_FOUND',
        413: 'VALIDATION_FAILED',
        429: 'RATE_LIMITED',
      };
      code = byStatus[status] ?? 'INTERNAL';
      const body = exception.getResponse();
      message = typeof body === 'string' ? body : ((body as { message?: string }).message ?? exception.message);
    }

    if (status >= 500) this.log.error({ err: exception, requestId }, (exception as Error)?.message);
    const envelope: ApiErrorEnvelope = { error: { code, message, details, requestId } };
    if (!res.headersSent) res.status(status).json(envelope);
  }
}
