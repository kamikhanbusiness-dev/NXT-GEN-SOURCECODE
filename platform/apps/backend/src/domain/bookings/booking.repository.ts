import type { Appointment, Slot } from './booking-policy';
import { Versioned, ListResult, Paging } from '../shared/repository';

// ---------------------------------------------------------------------------
export interface BookingRepository {
  findSlot(id: string): Promise<Slot | null>;
  /** Atomic capacity claim. false = full/blocked (BUSINESS-RULES #8). */
  claimSlot(id: string): Promise<boolean>;
  releaseSlot(id: string): Promise<void>;
  listOpenSlots(filter: { serviceId?: string; from: Date; to: Date }): Promise<Slot[]>;
  listSlots(filter: { from: Date; to: Date }): Promise<Slot[]>;
  createSlots(slots: Omit<Slot, 'id' | 'bookedCount'>[]): Promise<{ created: number; skippedOverlaps: number }>;
  createAppointment(
    a: Omit<Appointment, 'id' | 'reference' | 'version'> & {
      manageTokenHash: string;
      areaId: string | null;
      notes: string;
      rescheduledFromId?: string | null;
    },
  ): Promise<Appointment>;
  findAppointment(id: string): Promise<Appointment | null>;
  /** Pipeline views: every (non-deleted) job for a lead or for a quotation, newest first. */
  listByLead(leadId: string): Promise<Appointment[]>;
  listByQuotation(quotationId: string): Promise<Appointment[]>;
  findByReference(reference: string, manageTokenHash: string): Promise<Appointment | null>;
  updateAppointment(
    id: string,
    expectedVersion: number,
    patch: Partial<Pick<Appointment, 'status' | 'startsAt' | 'endsAt' | 'slotId'>> & {
      cancelledAt?: Date;
      cancelledBy?: 'customer' | 'admin' | 'system';
      cancellationReason?: string;
      cutoffOverridden?: boolean;
    },
  ): Promise<Versioned<Appointment>>;
  countUpcomingByService(serviceId: string, now: Date): Promise<number>;
  listAppointments(
    filter: { from?: Date; to?: Date; status?: string[] },
    paging: Paging,
  ): Promise<ListResult<Appointment>>;
}
