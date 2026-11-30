import { Injectable, type CanActivate, type ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { hasRole, type AdminRole } from '@nxtgen/shared-types';
import type { Request } from 'express';
import { Database } from '../../../infrastructure/persistence/database/database';
import { SupabaseJwtVerifier } from '../../../infrastructure/auth/supabase-jwt.verifier';
import { RequestContextStore, type Actor } from '../../../shared/context/request-context';
import { AppError } from '../../../shared/errors/app-error';
import { IS_PUBLIC, MIN_ROLE } from '../decorators/route.decorators';

/**
 * Global guard: authenticates (Supabase JWT) and authorises (rank-based role from admin_users).
 * The role is looked up on every request, never trusted from the token, so revoking access
 * or demoting a user takes effect immediately.
 */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly verifier: SupabaseJwtVerifier,
    private readonly database: Database,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, targets)) return true;

    const req = context.switchToHttp().getRequest<Request & { actor?: Actor }>();
    const header = req.header('authorization') ?? '';
    const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
    if (!token) throw new AppError('UNAUTHENTICATED', 'Sign in required');

    const claims = await this.verifier.verify(token);
    const user = await this.database.root
      .selectFrom('admin_users')
      .select(['id', 'email', 'full_name', 'role_key', 'is_active'])
      .where('id', '=', claims.sub)
      .where('deleted_at', 'is', null)
      .executeTakeFirst();
    if (!user || !user.is_active)
      throw new AppError('FORBIDDEN', 'Your account does not have access to the admin portal');

    const actor: Actor = { id: user.id, email: user.email, fullName: user.full_name, role: user.role_key as AdminRole };
    const required =
      this.reflector.getAllAndOverride<AdminRole>(MIN_ROLE, targets) ??
      (['GET', 'HEAD', 'OPTIONS'].includes(req.method) ? 'viewer' : 'editor');
    if (!hasRole(actor.role, required)) {
      throw new AppError('FORBIDDEN', `This action requires the ${required.replace('_', ' ')} role`, {
        required,
        actual: actor.role,
      });
    }
    req.actor = actor;
    RequestContextStore.patch({ actor });
    return true;
  }
}
