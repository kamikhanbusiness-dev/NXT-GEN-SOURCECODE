import type { Versioned } from '../../domain/shared/repository';
import { AppError } from '../../shared/errors/app-error';

/** Turns an optimistic-lock outcome into a value or the right error (BUSINESS-RULES #13). */
export function unwrap<T extends { version: number }>(result: Versioned<T>, entity: string, id: string): T {
  switch (result.kind) {
    case 'ok':
      return result.value;
    case 'conflict':
      throw AppError.conflict(result.current.version, result.current);
    case 'not_found':
      throw AppError.notFound(entity, id);
  }
}
