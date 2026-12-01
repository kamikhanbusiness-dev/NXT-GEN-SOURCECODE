import { BookingPolicy, generateSlots, type Slot } from './booking-policy';
import { d, NOW, expectDomain } from '../shared/testing';

describe('bookings (BUSINESS-RULES #8, #9, #10)', () => {
  const slot = (o: Partial<Slot> = {}): Slot => ({
    id: 's',
    resourceKey: 'team-1',
    serviceId: null,
    startsAt: d('2026-12-03T09:00:00Z'),
    endsAt: d('2026-12-03T12:00:00Z'),
    timezone: 'Europe/London',
    capacity: 1,
    bookedCount: 0,
    isBlocked: false,
    ...o,
  });
  it('rejects full, blocked, past or service-mismatched slots', () => {
    expectDomain(() => BookingPolicy.assertBookable(slot({ bookedCount: 1 }), 'x', NOW), 'SLOT_UNAVAILABLE');
    expectDomain(() => BookingPolicy.assertBookable(slot({ isBlocked: true }), 'x', NOW), 'SLOT_UNAVAILABLE');
    expectDomain(() => BookingPolicy.assertBookable(slot({ startsAt: d('2026-11-30') }), 'x', NOW), 'SLOT_UNAVAILABLE');
    expectDomain(() => BookingPolicy.assertBookable(slot({ serviceId: 'other' }), 'x', NOW), 'SLOT_UNAVAILABLE');
  });
  it('enforces the cancellation cutoff for customers; admins override with a reason', () => {
    const soon = { status: 'confirmed' as const, startsAt: d('2026-12-01T20:00:00Z') };
    expectDomain(
      () => BookingPolicy.assertChangeAllowed(soon, { now: NOW, cutoffHours: 24, by: 'customer' }),
      'WITHIN_CUTOFF',
    );
    expectDomain(
      () => BookingPolicy.assertChangeAllowed(soon, { now: NOW, cutoffHours: 24, by: 'admin' }),
      'WITHIN_CUTOFF',
    );
    expect(
      BookingPolicy.assertChangeAllowed(soon, { now: NOW, cutoffHours: 24, by: 'admin', reason: 'Engineer ill' }),
    ).toEqual({ cutoffOverridden: true });
    expect(
      BookingPolicy.assertChangeAllowed(
        { ...soon, startsAt: d('2026-12-05') },
        { now: NOW, cutoffHours: 24, by: 'customer' },
      ),
    ).toEqual({ cutoffOverridden: false });
  });
  it('generates DST-safe slots: 09:00 London is 09:00Z in winter and 08:00Z in summer', () => {
    const winter = generateSlots({
      fromDate: '2026-12-07',
      toDate: '2026-12-07',
      weekdays: [1],
      times: ['09:00'],
      durationMinutes: 180,
      timezone: 'Europe/London',
    });
    const summer = generateSlots({
      fromDate: '2027-06-07',
      toDate: '2027-06-07',
      weekdays: [1],
      times: ['09:00'],
      durationMinutes: 180,
      timezone: 'Europe/London',
    });
    expect(winter[0]!.startsAt.toISOString()).toBe('2026-12-07T09:00:00.000Z');
    expect(summer[0]!.startsAt.toISOString()).toBe('2027-06-07T08:00:00.000Z');
    expect(
      generateSlots({
        fromDate: '2026-12-05',
        toDate: '2026-12-06',
        weekdays: [1, 2, 3, 4, 5],
        times: ['09:00'],
        durationMinutes: 60,
        timezone: 'Europe/London',
      }),
    ).toHaveLength(0);
  });
});
