/**
 * Placeholder marketing copy for the prototype. Replace with the client's
 * real testimonials, FAQs and articles before launch.
 */
type IconName = string; // icon names are validated by the block schemas when the seed is generated

export type Service = {
  slug: string;
  icon: IconName;
  title: string;
  summary: string;
  body: string;
  benefits: string[];
  from: string;
};

export const services: Service[] = [
  {
    slug: 'installation',
    icon: 'snowflake',
    title: 'Air Conditioning Installation',
    summary: 'Wall-mounted, multi-split, ducted and cassette systems, sized properly for each room.',
    body: 'We survey every room, calculate the real cooling load and recommend the smallest, quietest system that will do the job. Installs are usually completed in a single day with neat, colour-matched trunking and no mess left behind.',
    benefits: [
      'Free home survey & heat-load calculation',
      'Most homes fitted in one day',
      'Manufacturer warranty on every new system',
      'A+++ energy-efficient units',
    ],
    from: '£1,600',
  },
  {
    slug: 'servicing',
    icon: 'gauge',
    title: 'Servicing & Maintenance',
    summary: 'Annual servicing that keeps your system efficient, hygienic and within warranty.',
    body: 'A dirty system can use up to 30% more energy. Our service covers filter and coil cleaning, anti-bacterial treatment, refrigerant pressure checks and a full performance report.',
    benefits: [
      'Keeps your warranty valid',
      'Lower running costs',
      'Cleaner, healthier air',
      'Priority booking for plan members',
    ],
    from: '£95',
  },
  {
    slug: 'repairs',
    icon: 'wrench',
    title: 'Repairs & Breakdowns',
    summary: 'Fast diagnosis and repair for all major brands, whoever installed it.',
    body: 'Fault codes, leaks, strange noises or no cooling at all — we carry common parts on the van so most faults are fixed on the first visit.',
    benefits: [
      'Same or next-day call-outs',
      'All major brands repaired',
      'Leak detection & re-gas',
      'Upfront, fixed repair pricing',
    ],
    from: '£89',
  },
  {
    slug: 'domestic',
    icon: 'home',
    title: 'Home Air Conditioning',
    summary: 'Bedrooms, lofts, home offices and conservatories that stay comfortable all year.',
    body: 'The same unit that keeps you cool in July can also warm the room in January, using far less electricity than plug-in heaters.',
    benefits: [
      'Whisper-quiet bedroom units',
      'Heating & cooling in one',
      'Smart Wi-Fi control',
      'Discreet, tidy installs',
    ],
    from: '£1,600',
  },
  {
    slug: 'commercial',
    icon: 'building',
    title: 'Commercial Air Conditioning',
    summary: 'Offices, shops, restaurants and server rooms across Nottinghamshire.',
    body: 'We design and install systems for businesses of every size, with out-of-hours fitting to avoid disruption and planned maintenance contracts to keep everything running.',
    benefits: [
      'Out-of-hours installation',
      'Leak checks & service records',
      'Planned maintenance contracts',
      'Server & comms room cooling',
    ],
    from: '£2,200',
  },
];

export const processSteps = [
  {
    icon: 'pound',
    title: 'Get an instant estimate',
    text: 'Answer a few quick questions online and see a price range straight away.',
  },
  {
    icon: 'calendar',
    title: 'Free home survey',
    text: 'An engineer visits, measures up and confirms a fixed price — no obligation.',
  },
  {
    icon: 'snowflake',
    title: 'Professional install',
    text: 'Most single-room installs are finished in a day, with neat trunking and no mess left behind.',
  },
  {
    icon: 'shield',
    title: 'Aftercare',
    text: 'Manufacturer warranty, annual servicing and a local number to call if anything goes wrong.',
  },
] as const satisfies readonly { icon: IconName; title: string; text: string }[];

export const features = [
  {
    icon: 'engineer',
    title: 'Sized properly',
    text: 'Every room is surveyed and measured, so your system is the right size: not too weak, not oversized.',
  },
  {
    icon: 'trophy',
    title: 'Quality of workmanship',
    text: 'Neat pipe routes, colour-matched trunking and meticulous attention to detail.',
  },
  {
    icon: 'globe',
    title: 'Local coverage',
    text: 'Based in Nottingham with fast surveys and call-outs across the county.',
  },
  {
    icon: 'star',
    title: 'Instant online price',
    text: 'See an estimated price online in a couple of minutes, before you give us any details.',
  },
  {
    icon: 'card',
    title: 'Clear, fixed pricing',
    text: 'Your price is confirmed in writing after a free survey, so you know the cost before any work starts.',
  },
  {
    icon: 'briefcase',
    title: 'Manufacturer warranty',
    text: "Every new system comes with the manufacturer's warranty, and we explain what it covers before you buy.",
  },
  {
    icon: 'shield',
    title: 'Homes and businesses',
    text: 'From a single bedroom unit to multi-room systems for offices, shops and restaurants.',
  },
  {
    icon: 'leaf',
    title: 'Sustainable practices',
    text: 'A+++ energy-efficient systems and responsible refrigerant recovery and recycling.',
  },
] as const satisfies readonly { icon: IconName; title: string; text: string }[];

export const faqs = [
  {
    q: 'How much does air conditioning cost in Nottingham?',
    a: 'A single wall-mounted system for one room typically costs from £1,600 fully installed, depending on the unit size, brand and how far the outdoor unit is from the indoor unit. Use our online estimator for a tailored range.',
  },
  {
    q: 'How long does installation take?',
    a: "Most single-room installations are completed in one day. Multi-room and commercial systems usually take two to four days. We'll give you a clear timeline at survey.",
  },
  {
    q: 'Do I need planning permission?',
    a: "Usually not, for a house in England. Air conditioning that heats as well as cools (an air-to-air heat pump) can normally be fitted under permitted development, but only if the outdoor unit meets the MCS 020(a) noise standard and the size and position limits. A system used only for cooling doesn't qualify. Listed buildings need consent, and in a conservation area the outdoor unit can't go on a wall or roof that faces a road. Flats and Wales have different rules. We check your home against these rules at the survey.",
  },
  {
    q: 'Can air conditioning heat my home too?',
    a: 'Yes. Every system we install can run in reverse, providing efficient heating in winter as well as cooling in summer.',
  },
  {
    q: 'Is air conditioning noisy?',
    a: 'Modern indoor units run as low as 19dB on night mode — quieter than a whisper. Outdoor units are positioned carefully to keep noise away from bedrooms and neighbours.',
  },
  {
    q: 'Do air conditioning installers need to be certified?',
    a: 'Yes. By law, anyone who installs air conditioning or works on its refrigerant must hold F-Gas certification. You are welcome to ask to see certification details before any work is booked.',
  },
] as const;

/** Equipment brands NXTGEN fit (client, 25 Nov 2026). */
export const brands = ['Samsung', 'Daikin', 'Mitsubishi', 'Hitachi'] as const;

export const posts = [
  {
    title: 'How to choose the right size air conditioner for your room',
    excerpt: "kW, BTU and why bigger isn't better — a plain-English guide to sizing.",
    tag: 'Buying guide',
    read: '6 min',
  },
  {
    title: 'Air conditioning running costs in the UK: what to expect',
    excerpt: 'Real-world running costs for bedrooms, living rooms and offices.',
    tag: 'Running costs',
    read: '5 min',
  },
  {
    title: 'Keeping a loft conversion cool in summer',
    excerpt: 'Why lofts overheat and the best ways to fix it for good.',
    tag: 'Home comfort',
    read: '4 min',
  },
  {
    title: 'Does air conditioning need planning permission?',
    excerpt: 'Permitted development rules explained for homeowners.',
    tag: 'Regulations',
    read: '5 min',
  },
  {
    title: 'Office air conditioning: a guide for small businesses',
    excerpt: 'Comfort, compliance and keeping staff productive.',
    tag: 'Commercial',
    read: '8 min',
  },
] as const;
