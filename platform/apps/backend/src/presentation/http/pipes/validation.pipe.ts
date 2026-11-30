import { ValidationPipe, type ValidationError, type ValidationPipeOptions } from '@nestjs/common';
import { AppError } from '../../../shared/errors/app-error';

function flatten(errors: ValidationError[], parent = '', out: Record<string, string[]> = {}): Record<string, string[]> {
  for (const e of errors) {
    const path = parent ? `${parent}.${e.property}` : e.property;
    if (e.constraints) out[path] = Object.values(e.constraints);
    if (e.children?.length) flatten(e.children, path, out);
  }
  return out;
}

/**
 * Global validation (BUSINESS-RULES #15): whitelist strips unknown properties and
 * forbidNonWhitelisted rejects them, so clients cannot mass-assign columns.
 */
export const validationOptions: ValidationPipeOptions = {
  whitelist: true,
  forbidNonWhitelisted: true,
  transform: true,
  transformOptions: { enableImplicitConversion: false },
  stopAtFirstError: false,
  exceptionFactory: (errors) =>
    new AppError('VALIDATION_FAILED', 'Some fields are invalid', { fields: flatten(errors) }),
};

export const globalValidationPipe = new ValidationPipe(validationOptions);
