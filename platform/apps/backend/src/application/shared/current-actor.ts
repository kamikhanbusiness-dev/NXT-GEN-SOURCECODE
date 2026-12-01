import { hasRole, type AdminRole } from '@nxtgen/shared-types';
import { RequestContextStore, type Actor } from '../../shared/context/request-context';
import { AppError } from '../../shared/errors/app-error';

export function currentActor(): Actor {
  const actor = RequestContextStore.get()?.actor;
  if (!actor) throw new AppError('UNAUTHENTICATED', 'Sign in required');
  return actor;
}

export const actorHas = (role: AdminRole): boolean => hasRole(RequestContextStore.get()?.actor?.role, role);
