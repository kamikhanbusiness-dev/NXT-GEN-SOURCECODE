import { decideDuplicate, normalizeEmail, normalizePhone, scoreLead } from './lead';
import { d, NOW } from '../shared/testing';

describe('leads (BUSINESS-RULES #11)', () => {
  it('normalises gmail and UK phones', () => {
    expect(normalizeEmail(' John.Smith+ads@GoogleMail.com ')).toBe('johnsmith@gmail.com');
    expect(normalizeEmail('a.b+x@company.co.uk')).toBe('a.b@company.co.uk');
    expect(normalizePhone('07911 123456')).toBe('+447911123456');
    expect(normalizePhone('123')).toBeNull();
  });

  const cand = (o: Partial<Parameters<typeof decideDuplicate>[1][number]>) => ({
    id: 'l1',
    status: 'new' as const,
    emailNormalized: 'a@x.com',
    phoneE164: null,
    createdAt: d('2026-11-20'),
    duplicateOfId: null,
    ...o,
  });
  it('attaches to an open recent lead, links to a closed one, creates otherwise', () => {
    expect(decideDuplicate({ emailNormalized: 'a@x.com', phoneE164: null }, [cand({})], 90, NOW)).toEqual({
      action: 'attach',
      leadId: 'l1',
      matchedOn: 'email',
    });
    expect(
      decideDuplicate({ emailNormalized: 'a@x.com', phoneE164: null }, [cand({ status: 'won' })], 90, NOW),
    ).toMatchObject({ action: 'create_linked', duplicateOfId: 'l1' });
    expect(
      decideDuplicate(
        { emailNormalized: null, phoneE164: '+447911123456' },
        [cand({ phoneE164: '+447911123456' })],
        90,
        NOW,
      ),
    ).toMatchObject({ action: 'attach', matchedOn: 'phone' });
    expect(decideDuplicate({ emailNormalized: 'b@x.com', phoneE164: null }, [cand({})], 90, NOW)).toEqual({
      action: 'create',
    });
  });
  it('scores within 0..100', () => {
    const s = scoreLead({
      hasEmail: true,
      hasPhone: true,
      source: 'booking',
      inServiceArea: true,
      estimatedValueMinor: 400_000,
      submissionCount: 2,
      wantsSoonDays: 3,
    });
    expect(s).toBe(95); // 10+15+25+15+15+5+10
    expect(
      scoreLead({ hasEmail: true, hasPhone: false, source: 'other', inServiceArea: false, submissionCount: 1 }),
    ).toBe(0);
  });
});
