import { TZDate } from '@date-fns/tz';
import type { AppointmentStatus } from '@nxtgen/shared-types';
import { DomainError } from '../shared/domain-error';

export interface Slot {
  id: string;
  resourceKey: string;
  serviceId: string | null;
  startsAt: Date;
  endsAt: Date;
  timezone: string;
  capacity: number;
  bookedCount: number;
  isBlocked: boolean;
}

export interface Appointment {
  id: string;
  reference: string;
  /** The lead this job belongs to (set for every booking since the sales pipeline migration). */
  leadId: string | null;
  /** The accepted quotation this job carries out, when booked from one. */
  quotationId: string | null;
  serviceId: string;
  slotId: string | null;
  startsAt: Date;
  endsAt: Date;
  customerTimezone: string;
  status: AppointmentStatus;
  customerName: string;
  email: string | null;
  phone: string | null;
  postcode: string | null;
  version: number;
}

export const ACTIVE_APPOINTMENT_STATUSES: readonly AppointmentStatus[] = ['pending', 'confirmed'];

export function isValidTimeZone(tz: string): boolean {
  try {
    new Intl.DateTimeFormat('en-GB', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export const BookingPolicy = {
  /** Pre-flight check before the atomic DB claim (which is the real guarantee, BUSINESS-RULES #8). */
  assertBookable(slot: Slot, serviceId: string, now: Date): void {
    if (slot.isBlocked) throw new DomainError('SLOT_UNAVAILABLE', 'This time is no longer available');
    if (slot.startsAt.getTime() <= now.getTime())
      throw new DomainError('SLOT_UNAVAILABLE', 'This time has already passed');
    if (slot.bookedCount >= slot.capacity)
      throw new DomainError('SLOT_UNAVAILABLE', 'This time has just been booked. Please pick another.');
    if (slot.serviceId && slot.serviceId !== serviceId) {
      throw new DomainError('SLOT_UNAVAILABLE', 'This time is reserved for a different service');
    }
  },

  /**
   * BUSINESS-RULES #10: customers cannot cancel or reschedule within the cutoff; admins can,
   * with a reason (recorded as cutoff_overridden).
   */
  assertChangeAllowed(
    appt: Pick<Appointment, 'status' | 'startsAt'>,
    opts: { now: Date; cutoffHours: number; by: 'customer' | 'admin'; reason?: string },
  ): { cutoffOverridden: boolean } {
    if (!ACTIVE_APPOINTMENT_STATUSES.includes(appt.status)) {
      throw new DomainError('INVALID_TRANSITION', `A ${appt.status} appointment cannot be changed`);
    }
    const hoursUntil = (appt.startsAt.getTime() - opts.now.getTime()) / 3_600_000;
    if (hoursUntil >= opts.cutoffHours) return { cutoffOverridden: false };
    if (opts.by === 'admin') {
      if (!opts.reason?.trim()) {
        throw new DomainError(
          'WITHIN_CUTOFF',
          `Within ${opts.cutoffHours}h of the appointment: a reason is required to override`,
        );
      }
      return { cutoffOverridden: true };
    }
    throw new DomainError(
      'WITHIN_CUTOFF',
      `Changes within ${opts.cutoffHours} hours of the appointment must be made by phone`,
      {
        cutoffHours: opts.cutoffHours,
      },
    );
  },
};

/**
 * Generates slots in local wall-clock time for a business timezone, so 09:00 stays 09:00
 * across DST changes (BUSINESS-RULES #9). Returns UTC instants.
 */
export function generateSlots(input: {
  fromDate: string; // YYYY-MM-DD
  toDate: string; // inclusive
  weekdays: number[]; // ISO 1=Mon … 7=Sun
  times: string[]; // "09:00"
  durationMinutes: number;
  timezone: string;
}): { startsAt: Date; endsAt: Date }[] {
  if (!isValidTimeZone(input.timezone))
    throw new DomainError('VALIDATION_FAILED', `Unknown timezone ${input.timezone}`);
  const out: { startsAt: Date; endsAt: Date }[] = [];
  const [fy, fm, fd] = input.fromDate.split('-').map(Number) as [number, number, number];
  const [ty, tm, td] = input.toDate.split('-').map(Number) as [number, number, number];
  const end = Date.UTC(ty, tm - 1, td);
  const days = Math.round((end - Date.UTC(fy, fm - 1, fd)) / 86_400_000);
  if (days < 0 || days > 120) throw new DomainError('VALIDATION_FAILED', 'Date range must be 0–120 days');

  for (let i = 0; i <= days; i++) {
    const day = new Date(Date.UTC(fy, fm - 1, fd + i));
    const isoDow = ((day.getUTCDay() + 6) % 7) + 1;
    if (!input.weekdays.includes(isoDow)) continue;
    for (const t of input.times) {
      const [h, m] = t.split(':').map(Number) as [number, number];
      const local = new TZDate(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h, m, 0, input.timezone);
      const startsAt = new Date(local.getTime());
      out.push({ startsAt, endsAt: new Date(startsAt.getTime() + input.durationMinutes * 60_000) });
    }
  }
  return out;
}
