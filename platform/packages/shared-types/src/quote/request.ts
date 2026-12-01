/**
 * A quote request from the website's instant quote wizard. The schema is BUILT FROM the current
 * estimator settings, so the options offered, which contact fields are required, room limits and
 * the error messages all follow the admin portal. The website and the API use the same builder.
 */
import { z } from 'zod';
import { contactNeedsEither, type QuoteEstimator } from '../content/quote';
import { UK_PHONE_RE } from '../content/site';
import { toMetres } from './estimate';

const UK_POSTCODE_RE = /^[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}$/i;
const keys = <T extends object>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];
const oneOf = (values: readonly string[], message: string) =>
  z.string({ error: message }).refine((v) => values.includes(v), { message });

/**
 * The parts every quote submission shares: the property, the rooms and the options, plus the
 * cross-field checks on them. Used by the full quote request and by "email me my estimate".
 */
function quoteParts(cfg: QuoteEstimator) {
  const f = cfg.form;
  // Checked on the fields themselves (not only in the cross-field step), so every mistake is reported at once.
  const allBuildings = [...f.buildingTypes.domestic, ...f.buildingTypes.commercial].map((b) => b.value);
  const allSizes = [...f.propertySizes.domestic, ...f.propertySizes.commercial].map((x) => x.value);
  const maxFt = f.maxRoomLengthM / 0.3048; // loose bound per field; the exact unit-aware check runs below
  const side = (missing: string) =>
    z
      .number({ error: missing })
      .positive('Enter a number greater than 0')
      .max(maxFt, `Must be between 1 and ${f.maxRoomLengthM} m`);

  const room = z.object({
    name: z.string().trim().max(60).optional().default(''),
    type: z.enum(keys(cfg.roomTypes), { error: 'Choose the room type' }),
    length: side('Enter the length'),
    width: side('Enter the width'),
    ceilingHeight: z.number().positive().optional(),
    insulation: z.enum(keys(cfg.cooling.insulation)),
    sun: z.enum(keys(cfg.cooling.sunExposure)),
    occupants: z.number().int().min(0).max(100),
  });

  const fields = {
    propertyType: z.enum(keys(cfg.propertyMultiplier), { error: 'Choose home or business' }),
    building: oneOf(allBuildings, 'Choose the type of property'),
    size: oneOf(allSizes, 'Choose the property size'),
    unit: z.enum(['m', 'ft']).default('m'),
    rooms: z
      .array(room)
      .min(1, 'Add at least one room')
      .max(f.maxRooms, `You can add up to ${f.maxRooms} rooms online; call us for bigger projects`),
    options: z.object({
      unitType: z.enum(keys(cfg.unitTypes)),
      installType: z.enum(keys(cfg.installType)),
      pipework: z.enum(keys(cfg.pipework)),
      outdoorMounting: z.enum(keys(cfg.outdoorMounting)),
      floorLevel: z.enum(keys(cfg.floorLevel)),
      electrics: z.enum(keys(cfg.electrics)),
      addOns: z
        .array(z.enum(keys(cfg.addOns)))
        .max(10)
        .default([]),
    }),
    /** Spam traps (same as other website forms) */
    website: z.string().optional(),
    startedAt: z.number().int().optional(),
    attribution: z.record(z.string(), z.string().max(300)).optional(),
  };

  const refineQuote = (
    v: {
      propertyType: string;
      building: string;
      size: string;
      unit: 'm' | 'ft';
      rooms: { length: number; width: number; ceilingHeight?: number }[];
    },
    ctx: z.RefinementCtx,
  ) => {
    const pt = v.propertyType as keyof typeof f.buildingTypes;
    if (!f.buildingTypes[pt]?.some((b) => b.value === v.building))
      ctx.addIssue({ code: 'custom', path: ['building'], message: 'Choose the type of property' });
    if (!f.propertySizes[pt]?.some((s) => s.value === v.size))
      ctx.addIssue({ code: 'custom', path: ['size'], message: 'Choose the property size' });
    const unit = v.unit;
    const max = f.maxRoomLengthM;
    v.rooms.forEach((r, i) => {
      for (const k of ['length', 'width'] as const) {
        const m = toMetres(r[k], unit);
        if (m < 1 || m > max)
          ctx.addIssue({ code: 'custom', path: ['rooms', i, k], message: `Must be between 1 and ${max} m` });
      }
      if (r.ceilingHeight !== undefined) {
        const h = toMetres(r.ceilingHeight, unit);
        if (h < 2 || h > 8)
          ctx.addIssue({ code: 'custom', path: ['rooms', i, 'ceilingHeight'], message: 'Must be between 2 and 8 m' });
      }
    });
  };

  return { fields, refineQuote };
}

const firstName = z.string({ error: 'Enter your first name' }).trim().min(1, 'Enter your first name').max(60);
const consent = z.literal(true, { error: 'Please agree so we can contact you about your quote' });

export function buildQuoteRequestSchema(cfg: QuoteEstimator) {
  const f = cfg.form;
  const { fields, refineQuote } = quoteParts(cfg);
  const text = (max: number, mode: 'required' | 'optional' | 'hidden', missing: string) =>
    mode === 'required'
      ? z.string({ error: missing }).trim().min(1, missing).max(max, `At most ${max} characters`)
      : z.string().trim().max(max, `At most ${max} characters`).optional().default('');

  return z
    .object({
      ...fields,
      contact: z.object({
        firstName,
        lastName: text(60, f.contact.lastName, 'Enter your last name'),
        email: text(160, f.contact.email, 'Enter your email address').refine(
          (v) => !v || z.email().safeParse(v).success,
          'Enter a valid email address, e.g. name@example.com',
        ),
        phone: text(20, f.contact.phone, 'Enter your phone number').refine(
          (v) => !v || UK_PHONE_RE.test(v),
          'Enter a UK phone number, e.g. 07123 456789',
        ),
        postcode: text(10, f.contact.postcode, 'Enter your postcode').refine(
          (v) => !v || UK_POSTCODE_RE.test(v),
          'Enter a valid UK postcode, e.g. NG1 5FS',
        ),
        callbackTime:
          f.contact.callbackTime === 'required'
            ? oneOf(
                f.callbackTimes.map((c) => c.value),
                'Choose a time for us to call',
              )
            : z.string().optional().default(''),
        notes: z.string().trim().max(2000, 'At most 2,000 characters').optional().default(''),
        consent,
      }),
    })
    .superRefine((v, ctx) => {
      refineQuote(v, ctx);
      if (
        f.contact.callbackTime === 'optional' &&
        v.contact.callbackTime &&
        !f.callbackTimes.some((c) => c.value === v.contact.callbackTime)
      )
        ctx.addIssue({ code: 'custom', path: ['contact', 'callbackTime'], message: 'Choose a time for us to call' });
      if (contactNeedsEither(f.contact) && !v.contact.email && !v.contact.phone)
        for (const k of ['phone', 'email'] as const)
          ctx.addIssue({ code: 'custom', path: ['contact', k], message: 'Enter a phone number or an email address' });
    });
}
export type QuoteRequest = z.infer<ReturnType<typeof buildQuoteRequestSchema>>;

/**
 * "Email me my estimate": the visitor's answers so far plus just a first name and an email address.
 * The server recalculates the price and sends a fixed template, so nothing the visitor typed is
 * mailed back except their first name.
 */
export function buildEstimateEmailSchema(cfg: QuoteEstimator) {
  const { fields, refineQuote } = quoteParts(cfg);
  return z
    .object({
      ...fields,
      contact: z.object({
        firstName,
        email: z
          .string({ error: 'Enter your email address' })
          .trim()
          .min(1, 'Enter your email address')
          .max(160, 'At most 160 characters')
          .refine((v) => !v || z.email().safeParse(v).success, 'Enter a valid email address, e.g. name@example.com'),
        consent,
      }),
    })
    .superRefine(refineQuote);
}
export type EstimateEmailRequest = z.infer<ReturnType<typeof buildEstimateEmailSchema>>;
