import { Body, type PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';
import { AppError } from '../../../shared/errors/app-error';

/** Validates a request body with a shared Zod schema; issues become VALIDATION_FAILED field errors. */
export class ZodValidationPipe<T> implements PipeTransform<unknown, T> {
  constructor(private readonly schema: ZodType<T>) {}

  transform(value: unknown): T {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    const fields: Record<string, string[]> = {};
    for (const issue of result.error.issues) {
      const path = issue.path.join('.') || '_';
      (fields[path] ??= []).push(issue.message);
    }
    throw new AppError('VALIDATION_FAILED', 'Some fields are invalid', { fields });
  }
}

/** `@ZodBody(schema)` = `@Body(new ZodValidationPipe(schema))` */
export const ZodBody = <T>(schema: ZodType<T>) => Body(new ZodValidationPipe(schema));
