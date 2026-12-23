import type { SiteView } from "@/lib/cms/site-view";
import Link from "next/link";
import { getSite } from "@/lib/cms/queries";
import { Icon, isIconName } from "@/components/ui/icon";
import { Container } from "@/components/ui/primitives";
import { CoverageMap } from "@/components/illustrations/CoverageMap";
import { CookieSettingsButton } from "@/components/consent/ConsentManager";

type PaymentMethod = SiteView["content"]["footer"]["payments"][number];

/** Payment badges (Site settings → Website copy → Footer). */
const PAYMENT_BADGES: Record<PaymentMethod, { label: string; cls: string }> = {
  visa: { label: "VISA", cls: "bg-[#1a1f71] text-white italic" },
  mastercard: { label: "Mastercard", cls: "bg-white text-[#eb001b]" },
  amex: { label: "AMEX", cls: "bg-[#2e77bc] text-white" },
  paypal: { label: "PayPal", cls: "bg-white text-[#003087] italic" },
  applepay: { label: "Apple Pay", cls: "bg-black text-white" },
  googlepay: { label: "Google Pay", cls: "bg-white text-[#3c4043]" },
  finance: { label: "Finance", cls: "bg-brand-400 text-white" },
  banktransfer: { label: "Bank transfer", cls: "bg-white/10 text-white ring-1 ring-white/30" },
};

/** Jurisdiction from the Companies House number prefix (SC = Scotland, NI = Northern Ireland). */
const registeredIn = (n: string) => (n.startsWith("SC") ? "Scotland" : n.startsWith("NI") ? "Northern Ireland" : "England and Wales");

const socialLabels: Record<string, string> = { facebook: "Facebook", instagram: "Instagram", google: "Google", linkedin: "LinkedIn", x: "X", youtube: "YouTube", tiktok: "TikTok" };

/** Footer from Site settings (contact, address, hours, social) and the footer menu. */
export async function Footer() {
  const site = await getSite();
  const { address } = site;
  const copy = site.content.footer;
  const info = site.menus.footer ?? [];
  const social = Object.entries(site.social ?? {}).filter(([, href]) => !!href) as [string, string][];
  return (
    <footer className="relative overflow-hidden bg-navy-950 pb-20 text-white sm:pb-0">
      {/* Red & blue swooshes behind the map card */}
      <div className="absolute -top-24 -left-24 h-72 w-[60%] rotate-[-6deg] rounded-[50%] bg-accent-600/90" aria-hidden="true" />
      <div className="absolute -top-28 -right-24 h-64 w-[50%] rotate-[8deg] rounded-[50%] bg-brand-400/80" aria-hidden="true" />

      <Container className="relative pt-14">
        <div data-reveal="zoom" className="grid overflow-hidden rounded-[2rem] bg-white shadow-2xl lg:grid-cols-[1fr_1.6fr]">
          <div className="relative bg-accent-600 p-8 sm:p-10">
            <div className="absolute inset-x-6 -bottom-3 h-6 rounded-b-3xl bg-brand-400 lg:hidden" aria-hidden="true" />
            <h2 className="font-display text-3xl font-extrabold text-white">Get in touch</h2>
            <ul className="mt-6 space-y-5 text-lg">
              <li className="flex items-center gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-accent-600">
                  <Icon name="phone" className="size-5" />
                </span>
                <a href={site.phoneHref} className="font-bold hover:underline">
                  {site.phone}
                </a>
              </li>
              <li className="flex items-center gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-accent-600">
                  <Icon name="mail" className="size-5" />
                </span>
                <a href={`mailto:${site.email}`} className="break-all hover:underline">
                  {site.email}
                </a>
              </li>
              {site.openingHours.length > 0 && (
                <li className="flex items-center gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-white text-accent-600">
                    <Icon name="clock" className="size-5" />
                  </span>
                  <span>
                    {site.openingHours.map((h) => (
                      <span key={h.days} className="block">
                        {h.days}: {h.hours}
                      </span>
                    ))}
                  </span>
                </li>
              )}
            </ul>
          </div>
          <CoverageMap />
        </div>
      </Container>

      <Container className="relative grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          {/* A service-area business (street hidden) shows where it is based, without street or postcode. */}
          <h2 className="font-display text-2xl font-bold text-white">{site.hideStreet ? "Based in" : "Address"}</h2>
          <address className="mt-5 text-lg leading-relaxed not-italic text-white/90">
            {(site.hideStreet ? [address.locality, address.region] : [address.street, address.locality, address.region, address.postcode])
              .filter(Boolean)
              .map((line, i, all) => (
                <span key={line} className="block">
                  {line}
                  {i < all.length - 1 ? "," : ""}
                </span>
              ))}
          </address>
          <h2 className="mt-8 font-display text-2xl font-bold text-white">{site.content.footer.callTitle}</h2>
          <a href={site.phoneHref} className="mt-4 block text-lg hover:text-brand-400">
            {site.phone}
          </a>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-white">Quick links</h2>
          <ul className="mt-5 space-y-3 text-lg text-white/90">
            {site.nav.services.slice(0, 5).map((s) => (
              <li key={s.slug}>
                <Link href={`/services/${s.slug}`} className="transition-colors hover:text-brand-400">
                  {s.name.replace("Air Conditioning ", "")}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/contact" className="transition-colors hover:text-brand-400">
                Contact Us
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-white">Information</h2>
          <ul className="mt-5 space-y-3 text-lg text-white/90">
            {info.map((l) => (
              <li key={`${l.label}-${l.href}`}>
                <Link href={l.href} className="transition-colors hover:text-brand-400">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          {copy.payments.length > 0 && (
            <>
              <h2 className="font-display text-2xl font-bold text-white">We accept</h2>
              <ul className="mt-5 flex flex-wrap gap-3">
                {copy.payments.map((m) => (
                  <li key={m} className={`grid h-10 min-w-16 place-items-center rounded-lg px-3 text-sm font-extrabold ${PAYMENT_BADGES[m].cls}`}>
                    {PAYMENT_BADGES[m].label}
                  </li>
                ))}
              </ul>
            </>
          )}
          {copy.paymentLink.enabled && copy.paymentLink.label && copy.paymentLink.href && (
            <Link
              href={copy.paymentLink.href === "{phoneHref}" ? site.phoneHref : copy.paymentLink.href}
              {...(copy.paymentLink.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}
              className="mt-6 inline-flex min-h-12 w-full max-w-72 items-center justify-center rounded-full bg-accent-600 font-bold uppercase transition-all hover:-translate-y-0.5 hover:bg-accent-700"
            >
              {copy.paymentLink.label}
            </Link>
          )}
          {social.some(([k]) => isIconName(k)) && (
            <>
              <h2 className="mt-8 font-display text-2xl font-bold text-white">Follow us</h2>
              <ul className="mt-4 flex gap-3">
                {social.map(([key, href]) =>
                  isIconName(key) ? (
                    <li key={key}>
                      <a
                        href={href}
                        aria-label={`${site.name} on ${socialLabels[key] ?? key}`}
                        rel="noopener me"
                        target="_blank"
                        className="grid size-12 place-items-center rounded-full bg-white text-navy-950 transition-all hover:-translate-y-1 hover:bg-brand-400 hover:text-white"
                      >
                        <Icon name={key} className="size-5" />
                      </a>
                    </li>
                  ) : null,
                )}
              </ul>
            </>
          )}
        </div>
      </Container>

      {site.nav.areas.length > 0 && (
        <Container className="relative border-t border-white/10 py-8">
          <nav aria-label="Areas we cover">
            <h2 className="font-display text-xl font-bold text-white">Areas we cover</h2>
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-white/85">
              {site.nav.areas.map((a) => (
                <li key={a.slug}>
                  <Link href={`/areas/${a.slug}`} className="transition-colors hover:text-brand-400">
                    Air conditioning {a.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </Container>
      )}

      <div className="relative bg-brand-400 text-center text-navy-950">
        {/* Bottom padding clears the mobile call/quote bar and the floating chat button. */}
        <Container className="space-y-4 pt-7 pb-40 text-[0.95rem] leading-relaxed sm:pb-24 lg:pb-7">
          {copy.legalNote && <p>{copy.legalNote.replaceAll("{legalName}", site.legalName)}</p>}
          {site.company && (
            <p>
              {site.legalName} is registered in {registeredIn(site.company.number)}, company number {site.company.number}. Registered office:{" "}
              {site.company.registeredOffice}.
            </p>
          )}
          <p className="font-medium">
            © {site.legalName}. All rights reserved.
            {site.ga4MeasurementId && (
              <>
                {" · "}
                <CookieSettingsButton />
              </>
            )}
          </p>
        </Container>
      </div>
    </footer>
  );
}
