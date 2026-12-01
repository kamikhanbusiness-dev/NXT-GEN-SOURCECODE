import { describe, expect, it } from 'vitest';
import { channelForLead, jobStage, leadStatusIsAutomatic } from './pipeline';

describe('job stage of a quotation', () => {
  it('has no job until the quotation is accepted', () => {
    for (const s of ['new', 'in_review', 'quoted', 'rejected', 'expired'] as const) expect(jobStage(s, [])).toBeNull();
  });
  it('needs booking when accepted with no live job (never booked, cancelled or no-show)', () => {
    expect(jobStage('accepted', [])).toBe('to_schedule');
    expect(jobStage('accepted', [{ status: 'cancelled' }, { status: 'no_show' }])).toBe('to_schedule');
  });
  it('is booked while a job is pending or confirmed', () => {
    expect(jobStage('accepted', [{ status: 'cancelled' }, { status: 'confirmed' }])).toBe('scheduled');
    expect(jobStage('accepted', [{ status: 'pending' }])).toBe('scheduled');
  });
  it('is done once a job is completed', () => {
    expect(jobStage('accepted', [{ status: 'completed' }, { status: 'cancelled' }])).toBe('completed');
  });
});

describe('pipeline helpers', () => {
  it('treats a lead with any quotation or booking as automatic', () => {
    expect(leadStatusIsAutomatic({ quotations: 0, appointments: 0 })).toBe(false);
    expect(leadStatusIsAutomatic({ quotations: 1, appointments: 0 })).toBe(true);
    expect(leadStatusIsAutomatic({ quotations: 0, appointments: 1 })).toBe(true);
  });
  it('picks a quotation channel from the lead source', () => {
    expect(channelForLead('phone')).toBe('phone');
    expect(channelForLead('callback')).toBe('phone');
    expect(channelForLead('contact_form')).toBe('email');
    expect(channelForLead('manual')).toBe('other');
  });
});
