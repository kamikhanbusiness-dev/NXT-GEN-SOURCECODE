/**
 * Online quote estimator (the website's "Get a quote" wizard).
 *
 * Option keys (wallSplit, upTo5, wifi …) are fixed: the website's calculation and stored
 * submissions refer to them. Everything a person reads or pays is editable: labels, hints,
 * prices, multipliers and the cooling-load rules.
 *
 * Prices are whole pounds as [min, max] ranges (the estimator shows a range, not a single figure).
 */
import { z } from 'zod';
import { ICON_NAMES } from './blocks';

const trimmed = (max: number, label = 'This field') =>
  z.string().trim().max(max, `${label} must be ${max} characters or fewer`);
const required = (max: number, label = 'This field') => trimmed(max, label).min(1, `${label} is required`);

const pounds = z.number({ error: 'Enter an amount' }).min(0, 'Cannot be negative').max(100_000, 'Too large');
export const priceRangeSchema = z
  .tuple([pounds, pounds])
  .refine(([min, max]) => min <= max, { message: 'The lowest price must not be above the highest' });
export type PriceRange = z.infer<typeof priceRangeSchema>;

const multiplier = (max = 3) =>
  z.number({ error: 'Enter a number' }).min(0.1, 'At least 0.1').max(max, `At most ${max}`);

/** Indoor unit capacities (kW) the estimator sizes rooms to. JSON keys are the kW figure as text. */
export const UNIT_SIZE_KEYS = ['2', '2.5', '3.5', '5', '7.1', '10'] as const;
export type UnitSizeKey = (typeof UNIT_SIZE_KEYS)[number];

const labelled = { label: required(60, 'Label') };
const hinted = { ...labelled, hint: trimmed(120, 'Hint') };

const loadOption = z.object({ ...hinted, multiplier: multiplier(2) });
const unitType = z.object({
  ...labelled,
  description: trimmed(200, 'Description'),
  maxIndoorUnitsPerSystem: z.number().int().min(1, 'At least 1').max(12, 'At most 12'),
  systemBase: priceRangeSchema,
  /** Sizes left out are not sold for this unit type; the next size up is used. */
  perIndoorUnit: z.partialRecord(z.enum(UNIT_SIZE_KEYS), priceRangeSchema),
});
const perSystem = z.object({ ...labelled, perSystem: priceRangeSchema });
const perJob = z.object({ ...labelled, perJob: priceRangeSchema });

export const ADD_ON_UNITS = ['perIndoorUnit', 'perSystem', 'perJob', 'annual'] as const;

// ---------------------------------------------------------------- the quote form (website wizard)
const optionValue = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase words and hyphens')
  .max(40);
export const FIELD_MODES = ['required', 'optional', 'hidden'] as const;
export type FieldMode = (typeof FIELD_MODES)[number];

/**
 * Email and phone both set to "optional" means the visitor can give either one, but must give
 * at least one (so the team can always reply). The website and the API both apply this rule.
 */
export const contactNeedsEither = (c: { email: FieldMode; phone: FieldMode }) =>
  c.email === 'optional' && c.phone === 'optional';
/** title = short label in the progress bar; heading = the big question (*words* in red); intro under it. */
const step = z.object({
  title: required(40, 'Step label'),
  heading: required(120, 'Heading'),
  intro: trimmed(200, 'Intro'),
});

export const DEFAULT_QUOTE_FORM = {
  steps: {
    property: {
      title: 'Property',
      heading: 'Tell us about your *property*',
      intro: 'This helps us recommend the right type of system.',
    },
    rooms: {
      title: 'Rooms',
      heading: 'Which *rooms* need air conditioning?',
      intro: 'Add each room and its size — we’ll work out the cooling power needed as you type.',
    },
    options: {
      title: 'Options',
      heading: 'Choose your *system & options*',
      intro: 'Not sure? Leave the defaults — they suit most homes.',
    },
    details: {
      title: 'Your details',
      heading: 'Where should we send your *estimate*?',
      intro: 'We’ll email you a copy and call to arrange your free, no-obligation survey.',
    },
  },
  buildingTypes: {
    domestic: [
      { value: 'detached', label: 'Detached', icon: 'home' },
      { value: 'semi', label: 'Semi-detached', icon: 'home' },
      { value: 'terrace', label: 'Terrace', icon: 'home' },
      { value: 'flat', label: 'Flat / apartment', icon: 'building' },
      { value: 'bungalow', label: 'Bungalow', icon: 'home' },
      { value: 'static', label: 'Static / park home', icon: 'home' },
    ],
    commercial: [
      { value: 'office', label: 'Office', icon: 'building' },
      { value: 'retail', label: 'Shop / retail', icon: 'building' },
      { value: 'hospitality', label: 'Restaurant / hospitality', icon: 'building' },
      { value: 'industrial', label: 'Warehouse / industrial', icon: 'building' },
      { value: 'server', label: 'Server / comms room', icon: 'server' },
      { value: 'other', label: 'Other commercial', icon: 'building' },
    ],
  },
  propertySizes: {
    domestic: [
      { value: 'small', label: '1 – 2 bedrooms' },
      { value: 'medium', label: '3 bedrooms' },
      { value: 'large', label: '4 – 5 bedrooms' },
      { value: 'xl', label: '6+ bedrooms' },
    ],
    commercial: [
      { value: 'small', label: 'Under 100 m²' },
      { value: 'medium', label: '100 – 300 m²' },
      { value: 'large', label: '300 – 1,000 m²' },
      { value: 'xl', label: 'Over 1,000 m²' },
    ],
  },
  maxRooms: 12,
  maxRoomLengthM: 60,
  // Short contact step: first name, phone or email (both optional = either one), postcode. The rest is optional.
  contact: {
    lastName: 'optional',
    email: 'optional',
    phone: 'optional',
    postcode: 'required',
    callbackTime: 'optional',
    notes: 'optional',
  },
  callbackTimes: [
    { value: 'morning', label: 'Morning', hint: '8am – 12pm' },
    { value: 'afternoon', label: 'Afternoon', hint: '12pm – 5pm' },
    { value: 'evening', label: 'Evening', hint: '5pm – 7pm' },
    { value: 'anytime', label: 'Any time', hint: '' },
  ],
  promises: ['We won’t inundate you', 'We’ll keep it relevant', 'We’ll never share your details'],
  consentText: 'I agree to NXTGEN contacting me about this quote, and to the terms & conditions and privacy policy.',
  successTitle: 'Thanks, your quote request is in',
  successMessage: 'One of our engineers will call you to confirm the details and arrange a free survey.',
} as const;

const choice = z.object({
  value: optionValue,
  label: required(60, 'Option'),
  icon: z.enum(ICON_NAMES).default('home'),
});
const sizeChoice = z.object({ value: optionValue, label: required(60, 'Option') });
const unique = <T extends { value: string }>(a: T[]) => new Set(a.map((x) => x.value)).size === a.length;

export const quoteFormSchema = z
  .object({
    steps: z.object({ property: step, rooms: step, options: step, details: step }),
    buildingTypes: z.object({
      domestic: z.array(choice).min(1, 'Add at least one').max(12).refine(unique, 'Two options are the same'),
      commercial: z.array(choice).min(1, 'Add at least one').max(12).refine(unique, 'Two options are the same'),
    }),
    propertySizes: z.object({
      domestic: z.array(sizeChoice).min(1, 'Add at least one').max(8).refine(unique, 'Two options are the same'),
      commercial: z.array(sizeChoice).min(1, 'Add at least one').max(8).refine(unique, 'Two options are the same'),
    }),
    maxRooms: z.number().int().min(1, 'At least 1').max(20, 'At most 20'),
    maxRoomLengthM: z.number().min(5, 'At least 5 m').max(200, 'At most 200 m'),
    contact: z.object({
      lastName: z.enum(FIELD_MODES),
      email: z.enum(FIELD_MODES),
      phone: z.enum(FIELD_MODES),
      postcode: z.enum(FIELD_MODES),
      callbackTime: z.enum(FIELD_MODES),
      notes: z.enum(['optional', 'hidden']),
    }),
    callbackTimes: z
      .array(z.object({ value: optionValue, label: required(30, 'Time'), hint: trimmed(40, 'Hint') }))
      .min(1, 'Add at least one')
      .max(8)
      .refine(unique, 'Two options are the same'),
    /** “Our promise to you” points above the consent box (empty hides the box). */
    promises: z.array(required(60, 'Promise')).max(4).default([]),
    consentText: required(300, 'Consent wording'),
    successTitle: required(80, 'Thank-you heading'),
    successMessage: trimmed(300, 'Thank-you message'),
  })
  .superRefine((f, ctx) => {
    // Both "optional" means "ask for either, need at least one" (see contactNeedsEither).
    if (f.contact.email !== 'required' && f.contact.phone !== 'required' && !contactNeedsEither(f.contact))
      ctx.addIssue({
        code: 'custom',
        path: ['contact', 'phone'],
        message: 'Make email or phone required, or set both to optional to ask for either one, so you can reply',
      });
  });
export type QuoteForm = z.infer<typeof quoteFormSchema>;

/** Who new website quote requests are assigned to. */
export const ROUTING_MODES = ['unassigned', 'person', 'round_robin'] as const;
export const quoteRoutingSchema = z
  .object({ mode: z.enum(ROUTING_MODES), personId: z.string().uuid().nullable().default(null) })
  .refine((r) => r.mode !== 'person' || !!r.personId, {
    path: ['personId'],
    message: 'Choose who receives new requests',
  });
export type QuoteRouting = z.infer<typeof quoteRoutingSchema>;

export const quoteEstimatorSchema = z.object({
  currency: z.literal('GBP'),
  pricesIncludeVat: z.boolean(),
  /** Final figures are rounded to the nearest multiple of this (£). */
  roundTo: z.number().int().min(1, 'At least £1').max(1000, 'At most £1,000'),
  /** The estimate never shows less than this for an installation. 0 = no floor. */
  minimumInstallPrice: pounds,
  cooling: z.object({
    wattsPerCubicMetre: z.number().min(5).max(200),
    wattsPerPerson: z.number().min(0).max(500),
    occupantsIncluded: z.number().int().min(0).max(20),
    safetyMargin: z.number().min(1, 'At least 1 (no margin)').max(2, 'At most 2'),
    insulation: z.object({ good: loadOption, average: loadOption, poor: loadOption }),
    sunExposure: z.object({ low: loadOption, medium: loadOption, high: loadOption }),
  }),
  roomTypes: z.object(
    Object.fromEntries(
      (
        [
          'bedroom',
          'living',
          'office',
          'kitchen',
          'loft',
          'conservatory',
          'gardenRoom',
          'openPlan',
          'commercial',
          'serverRoom',
        ] as const
      ).map((k) => [k, z.object({ ...labelled, loadMultiplier: multiplier(3) })]),
    ) as Record<
      | 'bedroom'
      | 'living'
      | 'office'
      | 'kitchen'
      | 'loft'
      | 'conservatory'
      | 'gardenRoom'
      | 'openPlan'
      | 'commercial'
      | 'serverRoom',
      z.ZodObject<{ label: z.ZodString; loadMultiplier: z.ZodNumber }>
    >,
  ),
  unitTypes: z.object({ wallSplit: unitType, multiSplit: unitType, ducted: unitType, cassette: unitType }),
  installType: z.object({
    new: z.object({ ...hinted, perSystem: priceRangeSchema, multiplier: multiplier(2) }),
    replacement: z.object({ ...hinted, perSystem: priceRangeSchema, multiplier: multiplier(2) }),
  }),
  pipework: z.object({
    upTo5: perSystem,
    '6to15': perSystem,
    '16to25': perSystem,
    over25: perSystem,
    unsure: perSystem,
  }),
  outdoorMounting: z.object({ wallLow: perSystem, wallHigh: perSystem, ground: perSystem, roof: perSystem }),
  floorLevel: z.object({ ground: perJob, first: perJob, second: perJob, fourth: perJob }),
  electrics: z.object({ existing: perSystem, newCircuit: perSystem, unsure: perSystem }),
  propertyMultiplier: z.object({ domestic: multiplier(2), commercial: multiplier(2) }),
  addOns: z.object(
    Object.fromEntries(
      (['wifi', 'condensatePump', 'extendedWarranty', 'maintenancePlan'] as const).map((k) => [
        k,
        z.object({ ...hinted, unit: z.enum(ADD_ON_UNITS), price: priceRangeSchema }),
      ]),
    ) as Record<
      'wifi' | 'condensatePump' | 'extendedWarranty' | 'maintenancePlan',
      z.ZodObject<{
        label: z.ZodString;
        hint: z.ZodString;
        unit: z.ZodEnum<{ [K in (typeof ADD_ON_UNITS)[number]]: K }>;
        price: typeof priceRangeSchema;
      }>
    >,
  ),
  /** The website quote form: steps, options, which contact fields are asked, messages. */
  form: quoteFormSchema.default(() => JSON.parse(JSON.stringify(DEFAULT_QUOTE_FORM)) as QuoteForm),
  /** Who new website quote requests are assigned to. */
  routing: quoteRoutingSchema.default({ mode: 'unassigned', personId: null }),
});
export type QuoteEstimator = z.infer<typeof quoteEstimatorSchema>;
