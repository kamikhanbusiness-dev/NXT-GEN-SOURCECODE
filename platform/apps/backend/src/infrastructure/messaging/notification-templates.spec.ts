import { renderNotification, visitWhen } from './notification-templates';
import type { Env } from '../../shared/config/env';

const env = { BUSINESS_EMAIL: 'office@nxtgen.test', ADMIN_PORTAL_URL: 'https://admin.nxtgen.test' } as Env;

describe('office alerts for website enquiries', () => {
  it('emails the office about a call-back request with the number to ring', () => {
    const [m] = renderNotification(
      'lead.created',
      { leadId: 'l1', source: 'callback', fullName: 'Sarah Jones', phone: '07700 900123' },
      env,
    );
    expect(m).toMatchObject({ to: 'office@nxtgen.test', subject: 'Call-back request from Sarah Jones' });
    expect(m!.text).toContain('Phone: 07700 900123');
    expect(m!.text).toContain('https://admin.nxtgen.test/leads/l1');
  });

  it('includes what a contact-form enquiry is about', () => {
    const [m] = renderNotification(
      'lead.created',
      {
        leadId: 'l2',
        source: 'contact_form',
        fullName: 'Dan',
        email: 'dan@example.com',
        serviceLabel: 'Repair / breakdown',
      },
      env,
    );
    expect(m!.subject).toBe('New enquiry from Dan');
    expect(m!.replyTo).toBe('dan@example.com');
    expect(m!.text).toContain('About: Repair / breakdown');
  });

  it('does not email about leads typed into the portal', () => {
    expect(renderNotification('lead.created', { source: 'manual', fullName: 'Walk-in' }, env)).toEqual([]);
  });

  it('tells the office and the customer about a quotation request', () => {
    const msgs = renderNotification(
      'quotation.submitted',
      {
        quotationId: 'q1',
        reference: 'Q-2026-000001',
        customerName: 'Ann',
        email: 'ann@example.com',
        phone: '07700 900001',
      },
      env,
    );
    expect(msgs.map((m) => m.to)).toEqual(['office@nxtgen.test', 'ann@example.com']);
    expect(msgs[0]!.text).toContain('https://admin.nxtgen.test/quotations/q1');
  });

  it('flags new reviews for approval', () => {
    const [m] = renderNotification('review.submitted', { rating: 5 }, env);
    expect(m!.subject).toBe('New 5★ review waiting for approval');
  });
});

describe('visit emails', () => {
  const visit = {
    visitId: 'v1',
    reference: 'V-2026-000003',
    assigneeEmail: 'sam@nxtgen.test',
    customerName: 'Ann Lee',
    addressLine: '12 High St',
    postcode: 'NG1 1AA',
    dueDate: '2026-12-10',
    dueTime: '09:30',
    reason: 'assigned',
  };

  it('formats the visit date in words', () => {
    expect(visitWhen('2026-12-10', '09:30')).toBe('Thu, 10 Dec 2026 at 09:30');
    expect(visitWhen('2026-12-10', null)).toBe('Thu, 10 Dec 2026');
  });

  it('emails the assignee their new visit with a link', () => {
    const [m] = renderNotification('visit.assigned', visit, env);
    expect(m).toMatchObject({ to: 'sam@nxtgen.test' });
    expect(m!.subject).toContain('New visit V-2026-000003: Ann Lee');
    expect(m!.text).toContain('Where: 12 High St, NG1 1AA');
    expect(m!.text).toContain('https://admin.nxtgen.test/visits/v1');
  });

  it('says when a visit moved', () => {
    const [m] = renderNotification('visit.assigned', { ...visit, reason: 'rescheduled' }, env);
    expect(m!.subject).toMatch(/^Visit V-2026-000003 moved to/);
  });

  it('tells the office when a visit is done', () => {
    const [m] = renderNotification(
      'visit.completed',
      { visitId: 'v1', reference: 'V-1', customerName: 'Ann', completedByName: 'Sam', remarks: 'Survey done' },
      env,
    );
    expect(m!.to).toBe('office@nxtgen.test');
    expect(m!.text).toContain('Survey done');
  });
});
