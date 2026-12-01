import { describe, expect, it } from 'vitest';
import { contactNeedsEither, quoteEstimatorSchema, type QuoteEstimator } from '../content/quote';
import defaults from '../content/__fixtures__/quote-estimator.default.json';
import { calculateEstimate } from './estimate';
import { buildEstimateEmailSchema, buildQuoteRequestSchema } from './request';

const cfg = (patch?: (c: QuoteEstimator) => void): QuoteEstimator => {
  const c = quoteEstimatorSchema.parse(JSON.parse(JSON.stringify(defaults)));
  patch?.(c);
  return c;
};

const valid = {
  propertyType: 'domestic',
  building: 'semi',
  size: 'medium',
  unit: 'm',
  rooms: [
    {
      name: 'Main bedroom',
      type: 'bedroom',
      length: 3,
      width: 3,
      ceilingHeight: 2.4,
      insulation: 'average',
      sun: 'medium',
      occupants: 2,
    },
  ],
  options: {
    unitType: 'wallSplit',
    installType: 'new',
    pipework: 'upTo5',
    outdoorMounting: 'wallLow',
    floorLevel: 'ground',
    electrics: 'existing',
    addOns: [],
  },
  contact: {
    firstName: 'Sarah',
    lastName: 'Jones',
    email: 'sarah@example.com',
    phone: '07123 456789',
    postcode: 'NG1 5FS',
    callbackTime: 'morning',
    notes: '',
    consent: true,
  },
};
const errorsOf = (c: QuoteEstimator, input: unknown) => {
  const r = buildQuoteRequestSchema(c).safeParse(input);
  return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message]));
};

describe('shared quote estimate', () => {
  it('prices a 3 × 3 m bedroom at the launch range (minimum install price applied)', () => {
    const e = calculateEstimate(cfg(), valid as never);
    expect(e.installRange).toEqual([1600, 1900]);
    expect(e.indoorUnitCount).toBe(1);
    expect(e.notes.join(' ')).toContain('Installations start from £1,600');
  });

  it('follows the admin settings (a higher minimum moves the price)', () => {
    const e = calculateEstimate(
      cfg((c) => (c.minimumInstallPrice = 2000)),
      valid as never,
    );
    expect(e.installRange![0]).toBe(2000);
  });
});

describe('quote request validation (built from admin settings)', () => {
  it('accepts a complete request', () => {
    expect(errorsOf(cfg(), valid)).toEqual({});
  });

  it('requires consent and checks UK phone and postcode', () => {
    const e = errorsOf(cfg(), {
      ...valid,
      contact: { ...valid.contact, consent: false, phone: '12345', postcode: 'nope' },
    });
    expect(e['contact.consent']).toMatch(/agree/);
    expect(e['contact.phone']).toMatch(/UK phone/);
    expect(e['contact.postcode']).toMatch(/postcode/);
  });

  it('only accepts property options that exist in the settings', () => {
    expect(errorsOf(cfg(), { ...valid, building: 'castle' }).building).toBe('Choose the type of property');
    expect(
      errorsOf(cfg(), { ...valid, options: { ...valid.options, unitType: 'free-unit' } })['options.unitType'],
    ).toBeDefined();
  });

  it('enforces the room limits from the settings', () => {
    const c = cfg((x) => {
      x.form.maxRooms = 1;
      x.form.maxRoomLengthM = 10;
    });
    expect(errorsOf(c, { ...valid, rooms: [valid.rooms[0], valid.rooms[0]] }).rooms).toMatch(/up to 1 rooms/);
    expect(errorsOf(c, { ...valid, rooms: [{ ...valid.rooms[0], length: 12 }] })['rooms.0.length']).toBe(
      'Must be between 1 and 10 m',
    );
    // feet are converted: 30 ft ≈ 9.1 m is fine
    expect(
      errorsOf(c, { ...valid, unit: 'ft', rooms: [{ ...valid.rooms[0], length: 30, width: 12, ceilingHeight: 8 }] }),
    ).toEqual({});
  });

  it('honours required / optional / hidden contact fields', () => {
    const relaxed = cfg((x) => {
      x.form.contact.lastName = 'hidden';
      x.form.contact.postcode = 'optional';
      x.form.contact.callbackTime = 'hidden';
    });
    const { lastName: _l, postcode: _p, callbackTime: _c, ...rest } = valid.contact;
    expect(errorsOf(relaxed, { ...valid, contact: rest })).toEqual({});
    const strict = cfg((x) => (x.form.contact.lastName = 'required'));
    expect(errorsOf(strict, { ...valid, contact: rest })['contact.lastName']).toBe('Enter your last name');
  });

  it('defaults to a short contact step: phone or email, postcode, everything else optional', () => {
    const c = cfg().form.contact;
    expect(contactNeedsEither(c)).toBe(true);
    expect(c).toMatchObject({ postcode: 'required', lastName: 'optional', callbackTime: 'optional' });
  });

  it('settings must keep email or phone required (or both optional)', () => {
    const withContact = (email: string, phone: string) =>
      quoteEstimatorSchema.safeParse({
        ...cfg(),
        form: { ...cfg().form, contact: { ...cfg().form.contact, email, phone } },
      }).success;
    expect(withContact('optional', 'hidden')).toBe(false);
    expect(withContact('hidden', 'hidden')).toBe(false);
    expect(withContact('optional', 'optional')).toBe(true);
  });

  it('both email and phone optional: accepts either one, but not neither', () => {
    const either = cfg((x) => {
      x.form.contact.email = 'optional';
      x.form.contact.phone = 'optional';
    });
    expect(errorsOf(either, { ...valid, contact: { ...valid.contact, email: '' } })).toEqual({});
    expect(errorsOf(either, { ...valid, contact: { ...valid.contact, phone: '' } })).toEqual({});
    const neither = errorsOf(either, { ...valid, contact: { ...valid.contact, email: '', phone: '' } });
    expect(neither['contact.phone']).toBe('Enter a phone number or an email address');
    expect(neither['contact.email']).toBe('Enter a phone number or an email address');
    // a bad value is still reported as bad, not as missing
    expect(
      errorsOf(either, { ...valid, contact: { ...valid.contact, email: '', phone: '123' } })['contact.phone'],
    ).toMatch(/UK phone/);
  });
});

describe('"email me my estimate" request', () => {
  const body = { ...valid, contact: { firstName: 'Sarah', email: 'sarah@example.com', consent: true } };
  const errs = (input: unknown) => {
    const r = buildEstimateEmailSchema(cfg()).safeParse(input);
    return r.success ? {} : Object.fromEntries(r.error.issues.map((i) => [i.path.join('.'), i.message]));
  };

  it('needs only a first name, an email address and consent, whatever the contact settings', () => {
    expect(errs(body)).toEqual({});
  });

  it('always requires a valid email and consent', () => {
    expect(errs({ ...body, contact: { ...body.contact, email: '' } })['contact.email']).toBe(
      'Enter your email address',
    );
    expect(errs({ ...body, contact: { ...body.contact, email: 'nope' } })['contact.email']).toMatch(/valid email/);
    expect(errs({ ...body, contact: { ...body.contact, consent: false } })['contact.consent']).toMatch(/agree/);
  });

  it('applies the same property and room checks as a full request', () => {
    expect(errs({ ...body, building: 'castle' }).building).toBe('Choose the type of property');
    expect(errs({ ...body, rooms: [{ ...valid.rooms[0], length: 500 }] })['rooms.0.length']).toBeDefined();
  });

  it('drops anything else the visitor sends (no free text reaches the email)', () => {
    const r = buildEstimateEmailSchema(cfg()).parse({
      ...body,
      contact: { ...body.contact, notes: 'buy cheap pills' },
      message: 'spam',
    });
    expect(r.contact).toEqual({ firstName: 'Sarah', email: 'sarah@example.com', consent: true });
    expect('message' in r).toBe(false);
  });
});
