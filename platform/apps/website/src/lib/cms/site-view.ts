import { phoneHref, withContentDefaults, type MenuItem, type SiteSettings } from "@nxtgen/landing-page-contract";

export type NavService = { slug: string; name: string; icon: string | null; summary: string };
export type NavArea = { slug: string; name: string };

/** Site settings in the shape the components use (one place that knows the CMS settings structure). */
export function toSiteView(settings: SiteSettings, menus: Record<string, MenuItem[]>, nav: { services: NavService[]; areas: NavArea[] }) {
  const s = settings;
  const address = s.contact.address;
  return {
    name: s.identity.name,
    shortName: s.identity.shortName,
    legalName: s.identity.legalName || s.identity.name,
    /** Companies House details for the footer (shown only when both are filled in). */
    company:
      s.identity.companyNumber && s.identity.registeredOffice
        ? { number: s.identity.companyNumber, registeredOffice: s.identity.registeredOffice }
        : null,
    tagline: s.identity.tagline,
    logoUrl: s.identity.logoUrl ?? null,
    description: s.seo.defaultDescription,
    titleTemplate: s.seo.titleTemplate,
    defaultOgImage: s.seo.defaultOgImage ?? null,
    googleSiteVerification: s.seo.googleSiteVerification,
    ga4MeasurementId: s.seo.ga4MeasurementId,
    url: (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""),
    phone: s.contact.phone,
    phoneHref: phoneHref(s.contact.phone),
    email: s.contact.email,
    whatsapp: s.contact.whatsapp ?? "",
    address,
    hideStreet: s.contact.hideStreet,
    /**
     * One-line address for display. A service-area business (street hidden) shows only where it is based:
     * no street and no postcode, matching Google's rules for businesses without a customer-facing address.
     */
    addressLine: s.contact.hideStreet
      ? [address.locality, address.region].filter(Boolean).join(", ")
      : [address.street, `${address.locality} ${address.postcode}`.trim()].filter(Boolean).join(", "),
    geo: s.contact.geo ?? null,
    openingHours: s.hours.map((h) => ({
      days: h.label,
      hours: h.note || (h.opens && h.closes ? `${fmtTime(h.opens)} – ${fmtTime(h.closes)}` : "Closed"),
    })),
    openingHoursSpec: s.hours.filter((h) => h.opens && h.closes).map((h) => ({ days: h.days, opens: h.opens!, closes: h.closes! })),
    foundedYear: s.trust.foundedYear ?? null,
    rating: s.trust.showRating && s.trust.ratingValue && s.trust.ratingCount
      ? { value: s.trust.ratingValue, count: s.trust.ratingCount, source: s.trust.ratingSource || "Google" }
      : null,
    accreditations: s.trust.accreditations,
    social: s.social,
    announcement: s.announcement.enabled && s.announcement.text ? s.announcement : null,
    /** Marketing copy outside page blocks (Site settings → Website copy). */
    content: withContentDefaults((s as Partial<SiteSettings>).content),
    menus,
    nav,
  };
}
export type SiteView = ReturnType<typeof toSiteView>;

/** "08:00" → "8:00am" (matches the original copy). */
function fmtTime(t: string) {
  const [h, m] = t.split(":").map(Number) as [number, number];
  const suffix = h >= 12 ? "pm" : "am";
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, "0")}${suffix}`;
}
