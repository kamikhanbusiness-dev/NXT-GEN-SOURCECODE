import { renderNotification } from './notification-templates';
import type { Env } from '../../shared/config/env';

const env = { BUSINESS_EMAIL: 'office@nxtgen.test', ADMIN_PORTAL_URL: 'https://admin.nxtgen.test' } as Env;

describe('office alerts for website enquiries', () => {
  it('emails the office about a call-back request with the number to ring', () => {
    const [m] = renderNotification('lead.created', { leadId: 'l1', source: 'callback', fullName: 'Sarah Jones', phone: '07700 900123' }, env);
    expect(m).toMatchObject({ to: 'office@nxtgen.test', subject: 'Call-back request from Sarah Jones' });
    expect(m!.text).toContain('Phone: 07700 900123');
    expect(m!.text).toContain('https://admin.nxtgen.test/leads?q=07700%20900123');
  });

  it('labels the instant quote wizard and replies to the customer', () => {
    const [m] = renderNotification('lead.created', { source: 'quote_form', fullName: 'Dan', email: 'dan@example.com', message: 'ONLINE ESTIMATE: £1,600 – £1,900' }, env);
    expect(m!.subject).toBe('Online quote request from Dan');
    expect(m!.replyTo).toBe('dan@example.com');
    expect(m!.text).toContain('ONLINE ESTIMATE');
  });

  it('does not email about leads typed into the portal by staff', () => {
    expect(renderNotification('lead.created', { source: 'manual', fullName: 'Walk-in' }, env)).toEqual([]);
  });

  it('flags new reviews for approval', () => {
    const [m] = renderNotification('review.submitted', { rating: 5 }, env);
    expect(m!.subject).toBe('New 5★ review waiting for approval');
  });
});
