import { assertLeadMove, decideDuplicate, normalizeEmail, normalizePhone, serviceSlugFor } from './lead';

const now = new Date('2026-12-03T12:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * 86_400_000);
const lead = (over: Partial<Parameters<typeof decideDuplicate>[1][number]>) => ({
  id: 'l1',
  status: 'new' as const,
  emailNormalized: 'jane@example.com',
  phoneE164: '+447700900123',
  createdAt: daysAgo(2),
  ...over,
});

describe('lead normalisation', () => {
  it('treats gmail dots and +tags as the same address', () => {
    expect(normalizeEmail('Jane.Smith+ads@GMail.com')).toBe('janesmith@gmail.com');
    expect(normalizeEmail('bob+x@example.com')).toBe('bob@example.com');
  });
  it('normalises UK phone numbers to E.164', () => {
    expect(normalizePhone('07912 345678')).toBe('+447912345678');
    expect(normalizePhone('not a phone')).toBeNull();
  });
});

describe('duplicate leads (spec A11)', () => {
  const incoming = { emailNormalized: 'jane@example.com', phoneE164: null };

  it('attaches a repeat enquiry to an open lead within the window', () => {
    expect(decideDuplicate(incoming, [lead({})], 30, now)).toEqual({
      action: 'attach',
      leadId: 'l1',
      matchedOn: 'email',
    });
  });
  it('matches on phone too', () => {
    const r = decideDuplicate(
      { emailNormalized: null, phoneE164: '+447700900123' },
      [lead({ status: 'contacted' })],
      30,
      now,
    );
    expect(r).toEqual({ action: 'attach', leadId: 'l1', matchedOn: 'phone' });
  });
  it('makes a new lead when the match is closed or too old', () => {
    expect(decideDuplicate(incoming, [lead({ status: 'not_interested' })], 30, now)).toEqual({ action: 'create' });
    expect(decideDuplicate(incoming, [lead({ status: 'visit_scheduled' })], 30, now)).toEqual({ action: 'create' });
    expect(decideDuplicate(incoming, [lead({ createdAt: daysAgo(45) })], 30, now)).toEqual({ action: 'create' });
  });
});

describe('lead status moves', () => {
  it('allows the forward moves of spec §3.2', () => {
    expect(() => assertLeadMove({ status: 'new', reference: 'L-1' }, 'contacted')).not.toThrow();
    expect(() => assertLeadMove({ status: 'contacted', reference: 'L-1' }, 'not_interested')).not.toThrow();
  });
  it('refuses moving back or out of a final state', () => {
    expect(() => assertLeadMove({ status: 'contacted', reference: 'L-1' }, 'contacted')).toThrow();
    expect(() => assertLeadMove({ status: 'not_interested', reference: 'L-1' }, 'contacted')).toThrow();
  });
});

describe('enquiry subject → service', () => {
  it('maps the website choices', () => {
    expect(serviceSlugFor('New installation')).toBe('installation');
    expect(serviceSlugFor('Servicing / maintenance')).toBe('servicing');
    expect(serviceSlugFor('Repair / breakdown')).toBe('repairs');
    expect(serviceSlugFor('Commercial project')).toBe('commercial');
    expect(serviceSlugFor('Something else')).toBeNull();
  });
});
