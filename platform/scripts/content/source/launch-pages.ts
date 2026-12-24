/**
 * Launch SEO titles/descriptions and the legal pages (SEO audit, 22 Dec 2026).
 * supabase/migrations/20261222000016_prelaunch_content_fixes.sql applies the same values to existing databases.
 * Titles that already contain the business name are used as they are; others get "| NXTGEN Air Conditioning".
 */
import type { PageDocument, Seo } from '../../../packages/shared-types/src/index';

type SeoPatch = Partial<Pick<Seo, 'title' | 'description' | 'noindex'>>;

export const pageSeo: Record<string, SeoPatch> = {
  home: {
    description:
      'Air conditioning installation, servicing and repairs for homes and businesses in Nottingham and Nottinghamshire. Get an instant online estimate.',
  },
  about: {
    description:
      'Who we are: a Nottingham air conditioning company installing, servicing and repairing systems for homes and businesses. Call 07970 070021.',
  },
  areas: {
    title: 'Areas We Cover in Notts',
    description:
      'Air conditioning installation, servicing and repairs in Nottingham, Mansfield, Newark, Southwell, Hucknall and nearby Nottinghamshire towns.',
  },
  blog: {
    title: 'Air Con Advice & Guides',
    description:
      'Air conditioning guides from our Nottingham team: cooling a loft conversion, air con not cooling, planning permission and more.',
    noindex: false,
  },
  contact: {
    description:
      'Call 07970 070021 or email sales@nxtgenairconltd.com about air conditioning installation, servicing or repairs in Nottingham and Nottinghamshire.',
  },
  'get-a-quote': {
    title: 'Instant Air Con Quote',
    description:
      'Answer a few questions about your rooms and see an estimated air conditioning price for your home or business, then request a survey.',
  },
  'our-work': {
    title: 'Our Work',
    description:
      'Photos from air conditioning jobs by our Nottingham team, with the location and system fitted. See our loft bedroom installation in West Bridgford.',
  },
  services: {
    title: 'Aircon Services Nottingham',
    description:
      'Installation, servicing and repairs for home and commercial air conditioning in Nottingham and Nottinghamshire. Compare services and get an estimate.',
  },
};

export const serviceSeo: Record<string, SeoPatch> = {
  commercial: {
    title: 'Commercial Aircon Nottingham',
    description:
      'Commercial air conditioning for offices, shops, restaurants and server rooms in Nottinghamshire. Call 07970 070021 to arrange a survey.',
  },
  domestic: {
    description:
      'Air conditioning for bedrooms, lofts, home offices and conservatories in Nottingham, with cooling and heating from one system. Get an estimate.',
  },
  installation: {
    title: 'Aircon Installation Nottingham',
    description:
      'Wall-mounted, multi-split, ducted and cassette air conditioning installed in Nottingham, sized room by room. Get an instant online estimate.',
  },
  repairs: {
    title: 'Aircon Repairs Nottingham',
    description:
      'Air conditioning not cooling, leaking or showing a fault code? Repairs for all major brands around Nottingham. Call 07970 070021.',
  },
  servicing: {
    title: 'Aircon Servicing Nottingham',
    description:
      'Air conditioning servicing in Nottingham: filter and coil cleaning, refrigerant pressure checks and a performance report. Call 07970 070021.',
  },
};

/** Derby and Long Eaton stay noindex until Ian confirms he covers them (Q-14). */
export const areaSeo: Record<string, SeoPatch> = {
  arnold: {
    title: 'Air Conditioning in Arnold',
    description:
      'Bedrooms too hot to sleep in? Single and multi-split air conditioning for homes in Arnold and Mapperley (NG5, NG3). Call 07970 070021.',
  },
  beeston: {
    description:
      'Air conditioning for home offices, rentals and small businesses in Beeston and Chilwell (NG9): installation, servicing and repairs.',
    // Noindex until there is a real local job to show (SEO audit 24 Dec 2026: templated, under 20% unique).
    noindex: true,
  },
  carlton: {
    description:
      'Installation, servicing and repairs for homes, shops and offices in Carlton, Gedling and Netherfield (NG4). Get an instant online estimate.',
  },
  derby: {
    description:
      'Air conditioning installation and breakdown repairs in east Derby, including Borrowash and Spondon. Call 07970 070021 to check your postcode.',
    noindex: true,
  },
  grantham: {
    description:
      'Air conditioning installation, servicing and repairs in Grantham (NG31), Lincolnshire. Call 07970 070021 to check availability.',
  },
  hucknall: {
    description:
      'Keep a well-insulated Hucknall home (NG15) cool: correctly sized air conditioning, plus servicing and repairs. See an instant estimate.',
  },
  'long-eaton': {
    description:
      'Air conditioning for conservatories and garden rooms in Long Eaton and Sandiacre (NG10), cooling in summer and heating in winter.',
    noindex: true,
  },
  mansfield: {
    description:
      'Air conditioning for Mansfield homes, offices and light-industrial units (NG18, NG19): installation, planned servicing and repairs.',
    // Noindex until there is a real local job to show (SEO audit 24 Dec 2026: templated, under 20% unique).
    noindex: true,
  },
  newark: {
    description:
      'Homes, high-street shops and small commercial units in Newark-on-Trent (NG24): air conditioning installed, serviced and repaired.',
  },
  nottingham: {
    description:
      'Air conditioning for Nottingham flats, terraces and city-centre premises, from Sneinton to the Lace Market. Call 07970 070021.',
  },
  southwell: {
    description:
      'Quiet air conditioning for period and newer homes in Southwell and nearby villages (NG25). Ask us about a survey on 07970 070021.',
    // Noindex until there is a real local job to show (SEO audit 24 Dec 2026: templated, under 20% unique).
    noindex: true,
  },
  'west-bridgford': {
    description:
      'Loft or south-facing extension overheating in West Bridgford (NG2)? Air conditioning sized for the room. Get an instant estimate online.',
  },
};

export const legalPages: Record<string, PageDocument> = {
  'privacy-policy': {
    title: 'Privacy Policy',
    seo: {
      title: 'Privacy Policy',
      description:
        'How NXTGEN Air Conditioning uses the details you send through our quote, contact and callback forms, and your rights under UK data protection law.',
      noindex: false,
    },
    blocks: [
      {
        id: 'page-hero-privacy-policy',
        type: 'page_hero',
        hidden: false,
        title: 'Privacy *Policy*',
        body: '<p>How NXTGEN Air Conditioning collects, uses and protects the personal information you give us.</p>',
        tone: 'light',
        showActions: false,
        showServiceChips: false,
      },
      {
        id: 'rich-text-privacy-policy',
        type: 'rich_text',
        hidden: false,
        title: '',
        body: '<h2>Who we are</h2><p>NXTGEN Air Conditioning (“we”, “us”) installs, services and repairs air conditioning in Nottingham and Nottinghamshire. We are responsible for the personal information described here (the “controller”). Contact us about anything in this policy at <a href="mailto:sales@nxtgenairconltd.com">sales@nxtgenairconltd.com</a> or <a href="tel:+447970070021">07970 070021</a>.</p><h2>What we collect and why</h2><ul><li><strong>Quote requests</strong> (online estimator): the rooms and property details you enter, your name, phone number and/or email address, postcode, preferred callback time and any notes. We use them to prepare your estimate, contact you about it and arrange a survey.</li><li><strong>Emailed estimates</strong>: your first name and email address, to send you the estimate.</li><li><strong>Contact form</strong>: your name, email address, phone number (optional), the subject and your message, so we can reply.</li><li><strong>Callback requests</strong> (chat button): your name and phone number, so we can call you back.</li><li><strong>Customers</strong>: if we carry out work for you, your address, job details, quotations, invoices and payment records.</li><li><strong>Spam prevention</strong>: when you send a quote request we record a one-way scrambled (hashed) form of your IP address and your browser type. The hash cannot be turned back into your IP address.</li></ul><h2>Our legal basis</h2><ul><li>Taking steps you ask for before a contract (estimates, surveys, quotations) and carrying out a contract (the work itself).</li><li>Our legitimate interests in answering enquiries, running our business and keeping our forms free of spam.</li><li>Legal obligations, such as keeping tax and accounting records.</li></ul><p>We only send marketing messages if you have agreed to receive them, and you can opt out at any time.</p><h2>Who we share it with</h2><p>We never sell your information. A small number of service providers process it for us under contract: Supabase (our database, hosted in London), Render (our application server, hosted in Frankfurt, Germany), Vercel (website hosting) and Resend (email delivery). Some of these providers are based in, or may access data from, the United States. Where information leaves the UK it is protected by the safeguards UK data protection law requires.</p><p>We also share information when the law requires us to.</p><h2>How long we keep it</h2><ul><li>Enquiries and quotes that don\'t lead to work: up to two years after our last contact, so we can answer follow-up questions.</li><li>Customer records: six years after the end of the tax year in which the work was finished, as tax law requires.</li></ul><h2>Your rights</h2><p>You can ask for a copy of your information, ask us to correct or delete it, restrict or object to how we use it, or receive it in a portable format. Contact us using the details above and we will reply within one month.</p><p>You can also complain to the Information Commissioner’s Office (ICO) at <a href="https://ico.org.uk/make-a-complaint/">ico.org.uk/make-a-complaint</a> or on 0303 123 1113. We would appreciate the chance to put things right first.</p><h2>Cookies</h2><p>See our <a href="/cookie-policy">cookie policy</a>.</p><h2>Changes to this policy</h2><p>We will update this page if anything changes. Last updated 22 December 2026.</p>',
      },
    ],
  },
  'cookie-policy': {
    title: 'Cookie Policy',
    seo: {
      title: 'Cookie Policy',
      description:
        'The cookies and browser storage nxtgenairconltd.com uses. No advertising or analytics cookies; only what the online estimator needs to work.',
      noindex: false,
    },
    blocks: [
      {
        id: 'page-hero-cookie-policy',
        type: 'page_hero',
        hidden: false,
        title: 'Cookie *Policy*',
        body: '<p>The cookies and browser storage this website uses, and why.</p>',
        tone: 'light',
        showActions: false,
        showServiceChips: false,
      },
      {
        id: 'rich-text-cookie-policy',
        type: 'rich_text',
        hidden: false,
        title: '',
        body: '<h2>What this website uses</h2><p>This website does not use advertising or analytics cookies, and nothing on it tracks you across other websites. It only stores what it needs to work:</p><ul><li><strong>nxtgen-quote-v1</strong> (your browser’s local storage): saves your progress in the online estimator on your own device, so you don’t lose it if you leave the page. It is not sent to us, and it is removed when you send your request or start again.</li><li><strong>nxtgen-quote-exit-prompt</strong> (session storage): remembers that we have already shown you the “before you go” message, so you only see it once. It is deleted when you close the tab.</li><li><strong>nxtgen_preview</strong> (cookie): set only for our own staff while they preview unpublished changes. Visitors never receive it.</li></ul><p>These are strictly necessary for features you ask for, so the law does not require your consent for them.</p><h2>If this changes</h2><p>If we add analytics (for example Google Analytics) in future, we will ask for your consent first and list the cookies on this page.</p><h2>Managing cookies</h2><p>You can block or delete cookies and site data in your browser settings. The site still works, but the estimator won’t remember your progress.</p><p>Questions? Contact us at <a href="mailto:sales@nxtgenairconltd.com">sales@nxtgenairconltd.com</a> or <a href="tel:+447970070021">07970 070021</a>. Last updated 22 December 2026.</p>',
      },
    ],
  },
  terms: {
    title: 'Terms & Conditions',
    seo: {
      title: 'Terms & Conditions',
      description:
        'Terms for using nxtgenairconltd.com and its online estimator. Online prices are estimates; your fixed price is confirmed after a free survey.',
      noindex: false,
    },
    blocks: [
      {
        id: 'page-hero-terms',
        type: 'page_hero',
        hidden: false,
        title: 'Terms & *Conditions*',
        body: '<p>The terms for using this website and our online estimator.</p>',
        tone: 'light',
        showActions: false,
        showServiceChips: false,
      },
      {
        id: 'rich-text-terms',
        type: 'rich_text',
        hidden: false,
        title: '',
        body: '<h2>About these terms</h2><p>These terms apply to your use of nxtgenairconltd.com, run by NXTGEN Air Conditioning. By using the site you accept them. Any work we carry out for you is covered by the written quotation and terms we give you before work starts, not by this page.</p><h2>Online estimates</h2><p>Prices from our online estimator are estimates based on the information you give. They are not an offer or a contract. We confirm a fixed price in a written quotation after a free survey, and that quotation is what you accept if you go ahead.</p><h2>Information on this site</h2><p>We work to keep the site accurate and up to date, but product details, prices and availability can change. Illustrations are for guidance only.</p><h2>Using the site</h2><p>You may use the site to find information and to contact us. Please don’t misuse it, for example by trying to get round its security, sending spam through its forms, or copying its content for commercial use without our permission.</p><h2>Links to other websites</h2><p>We are not responsible for the content of websites we link to.</p><h2>Our liability</h2><p>Nothing in these terms limits our liability where the law does not allow it, including for death or personal injury caused by our negligence, or for fraud. Otherwise we are not liable for losses from using this site that were not foreseeable. If you are a consumer, these terms do not affect your legal rights.</p><h2>Privacy</h2><p>Our <a href="/privacy-policy">privacy policy</a> explains how we use the information you send us.</p><h2>Law</h2><p>These terms are governed by the law of England and Wales. If you live in Scotland or Northern Ireland you can also bring proceedings in your local courts.</p><p>Questions? Contact us at <a href="mailto:sales@nxtgenairconltd.com">sales@nxtgenairconltd.com</a> or <a href="tel:+447970070021">07970 070021</a>. Last updated 22 December 2026.</p>',
      },
    ],
  },
};
