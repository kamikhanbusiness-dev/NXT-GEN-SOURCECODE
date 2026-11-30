import { ServiceDeactivationPolicy, assertServiceTransition } from './service';
import { expectDomain } from '../shared/testing';

describe('services (BUSINESS-RULES #1)', () => {
  it('blocks deactivation of an in-use service unless an admin forces it', () => {
    const usage = { openQuotations: 2, upcomingAppointments: 1 };
    expectDomain(() => ServiceDeactivationPolicy.check(usage, { force: false, actorCanForce: true }), 'SERVICE_IN_USE');
    expectDomain(() => ServiceDeactivationPolicy.check(usage, { force: true, actorCanForce: false }), 'SERVICE_IN_USE');
    expect(() => ServiceDeactivationPolicy.check(usage, { force: true, actorCanForce: true })).not.toThrow();
    expect(() =>
      ServiceDeactivationPolicy.check(
        { openQuotations: 0, upcomingAppointments: 0 },
        { force: false, actorCanForce: false },
      ),
    ).not.toThrow();
  });
  it('rejects invalid status moves', () => {
    expectDomain(() => assertServiceTransition('active', 'draft'), 'INVALID_TRANSITION');
  });
});
