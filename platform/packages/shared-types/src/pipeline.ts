import type { AppointmentStatus, LeadSource, QuotationChannel, QuotationStatus } from './enums';

/**
 * Sales pipeline: lead → quotation → accepted → booked job → completed (BUSINESS-RULES #20).
 * Lead status itself is kept in step by the database (app.sync_lead_pipeline); these helpers
 * describe the same rules for the API and the admin portal.
 */

/** Where an accepted quotation's job stands. null = not accepted yet, so there's no job. */
export type JobStage = 'to_schedule' | 'scheduled' | 'completed';

export const JOB_STAGE_LABEL: Record<JobStage, string> = {
  to_schedule: 'Needs booking',
  scheduled: 'Job booked',
  completed: 'Job done',
};

export const LIVE_APPOINTMENT_STATUSES: readonly AppointmentStatus[] = ['pending', 'confirmed'];

export function jobStage(
  status: QuotationStatus,
  appointments: readonly { status: AppointmentStatus }[],
): JobStage | null {
  if (status !== 'accepted') return null;
  if (appointments.some((a) => a.status === 'completed')) return 'completed';
  if (appointments.some((a) => LIVE_APPOINTMENT_STATUSES.includes(a.status))) return 'scheduled';
  return 'to_schedule'; // never booked, or the booking was cancelled / no-show
}

/** A lead's status is automatic once it has any quotation or booking. */
export const leadStatusIsAutomatic = (counts: { quotations: number; appointments: number }) =>
  counts.quotations > 0 || counts.appointments > 0;

/** Channel for a quotation staff create from a lead, based on how the lead came in. */
export function channelForLead(source: LeadSource): QuotationChannel {
  switch (source) {
    case 'phone':
    case 'callback':
      return 'phone';
    case 'email':
    case 'contact_form':
      return 'email';
    case 'referral':
      return 'referral';
    case 'quote_form':
      return 'quote_form';
    default:
      return 'other';
  }
}
