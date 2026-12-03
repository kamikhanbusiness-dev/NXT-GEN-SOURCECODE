import type { ServiceStatus } from '@nxtgen/shared-types';
import { DomainError } from '../shared/domain-error';

export interface Service {
  id: string;
  categoryId: string | null;
  slug: string;
  name: string;
  summary: string;
  description: string;
  icon: string | null;
  scene: string;
  media: { url: string; alt: string; kind: 'image' | 'video' }[];
  benefits: string[];
  seo: Record<string, unknown>;
  isFeatured: boolean;
  status: ServiceStatus;
  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
  deletedAt: Date | null;
  version: number;
}

export interface ServiceUsage {
  /** New quotations for this service */
  openQuotations: number;
  /** Scheduled (not yet done) visits for this service */
  upcomingVisits: number;
}

/**
 * BUSINESS-RULES #1/#2: a service with new quotations or scheduled visits can only be
 * deactivated or deleted with `force`, and only by role ≥ admin.
 */
export const ServiceDeactivationPolicy = {
  check(usage: ServiceUsage, opts: { force: boolean; actorCanForce: boolean }): void {
    const inUse = usage.openQuotations > 0 || usage.upcomingVisits > 0;
    if (!inUse) return;
    if (opts.force && opts.actorCanForce) return;
    throw new DomainError(
      'SERVICE_IN_USE',
      `This service has ${usage.openQuotations} new quotation(s) and ${usage.upcomingVisits} scheduled visit(s). ` +
        (opts.actorCanForce
          ? 'Confirm to continue: existing records keep the service, but it will no longer be offered.'
          : 'Ask an admin to deactivate it.'),
      { ...usage, canForce: opts.actorCanForce },
    );
  },
};

export const SERVICE_STATUS_TRANSITIONS: Record<ServiceStatus, readonly ServiceStatus[]> = {
  draft: ['active', 'inactive'],
  active: ['inactive'],
  inactive: ['active', 'draft'],
};

export function assertServiceTransition(from: ServiceStatus, to: ServiceStatus): void {
  if (from === to) return;
  if (!SERVICE_STATUS_TRANSITIONS[from].includes(to)) {
    throw new DomainError('INVALID_TRANSITION', `A service cannot move from ${from} to ${to}`, { from, to });
  }
}
