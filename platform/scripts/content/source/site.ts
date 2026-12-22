/**
 * Business details used across the whole site (header, footer, JSON-LD,
 * emails, metadata). Edit these values to rebrand or update contact info —
 * nothing else in the codebase hard-codes them.
 */
export const site = {
  name: 'NXTGEN Air Conditioning',
  shortName: 'NXTGEN',
  // Companies House details: empty until Ian confirms company no. 16480819 is his (Q-10). The footer then shows them.
  legalName: '',
  companyNumber: '',
  registeredOffice: '',
  tagline: 'Air conditioning installation, servicing & repair in Nottingham',
  description:
    'Air conditioning installation, servicing and repairs for homes and businesses in Nottingham and Nottinghamshire. Get an instant online estimate.',
  /** The company's registered domain (client, 26 Nov 2026). */
  domain: 'nxtgenairconltd.com',
  /** Canonical origin for metadata, sitemap and JSON-LD. Override per environment with NEXT_PUBLIC_SITE_URL. */
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'https://nxtgenairconltd.com',

  // Contact — phone confirmed by Ian (Dec 2026)
  phone: '07970 070021',
  phoneHref: 'tel:+447970070021',
  email: 'sales@nxtgenairconltd.com', // client's address (26 Nov 2026); confirm it is the public one (Q-04)
  whatsapp: 'https://wa.me/447970070021',

  // Service-area business: no public street address (hideStreet), so no street, postcode or map pin.
  address: {
    street: '',
    locality: 'Nottingham',
    region: 'Nottinghamshire',
    postcode: '',
    country: 'GB',
  },
  hideStreet: true,

  // Opening hours, years trading, accreditations, rating and warranty length stay out until Ian confirms
  // them (SEO audit 2026-12-22, fixes/README.md "TO CONFIRM"). Add them in the Hub: Site settings.
  ratingSource: 'Google',

  social: {
    instagram: 'https://www.instagram.com/nxtgenairconltd/',
  },
} as const;

export const nav = [
  { href: '/services', label: 'Services' },
  { href: '/areas', label: 'Areas Covered' },
  { href: '/about', label: 'About' },
  { href: '/blog', label: 'Advice' },
  { href: '/contact', label: 'Contact' },
] as const;
