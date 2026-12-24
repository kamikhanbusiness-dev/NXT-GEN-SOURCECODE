import type { SiteView } from "@/lib/cms/site-view";
import Link from "next/link";
import { getSite } from "@/lib/cms/queries";
import { Icon, isIconName } from "@/components/ui/icon";
import { ButtonLink, Container } from "@/components/ui/primitives";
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
    <footer className="grain relative isolate overflow-hidden bg-navy-950 pb-20 text-white sm:pb-0">
      {/* Mood glow (follows the thermostat) instead of flat colour blocks. */}
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 left-1/2 -z-10 h-80 w-[min(70rem,140vw)] -translate-x-1/2 rounded-full bg-(--vibe-glow) opacity-[0.18] blur-3xl" />

      <Container className="relative pt-16">
        <div data-reveal="zoom" className="grid overflow-hidden rounded-2xl bg-white/[0.03] p-2 ring-1 ring-white/10 lg:grid-cols-[1fr_1.6fr]">
          <div className="flex flex-col p-6 sm:p-8">
            <p className="text-sm font-medium text-brand-300">Talk to a local engineer</p>
            <h2 className="mt-2 font-display text-3xl font-bold tracking-[-0.02em] text-white">Get in touch</h2>
            <ul className="mt-6 space-y-2.5">
              <li>
                <a href={site.phoneHref} className="group flex items-center gap-3.5 rounded-xl px-3 py-2.5 ring-1 ring-white/10 transition-colors ring-inset hover:bg-white/[0.06]">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-accent-600 text-white shadow-btn">
                    <Icon name="phone" className="size-4" />
                  </span>
                  <span className="text-lg font-semibold tracking-tight">{site.phone}</span>
                </a>
              </li>
              <li>
                <a href={`mailto:${site.email}`} className="group flex items-center gap-3.5 rounded-xl px-3 py-2.5 ring-1 ring-white/10 transition-colors ring-inset hover:bg-white/[0.06]">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10 text-white">
                    <Icon name="mail" className="size-4" />
                  </span>
                  <span className="break-all text-white/90">{site.email}</span>
                </a>
              </li>
              {site.openingHours.length > 0 && (
                <li className="flex items-center gap-3.5 px-3 py-2.5">
                  <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-white/10 text-white">
                    <Icon name="clock" className="size-4" />
                  </span>
                  <span className="text-sm text-white/75">
                    {site.openingHours.map((h) => (
                      <span key={h.days} className="block">
                        {h.days}: {h.hours}
                      </span>
                    ))}
                  </span>
                </li>
              )}
            </ul>
            <div className="mt-6 lg:mt-auto lg:pt-6">
              <ButtonLink href="/get-a-quote" icon="arrowRight">
                Get a quote
              </ButtonLink>
            </div>
          </div>
          <div className="overflow-hidden rounded-xl">
            <CoverageMap />
          </div>
        </div>
      </Container>

      <Container className="relative grid gap-10 py-16 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          {/* A service-area business (street hidden) shows where it is based, without street or postcode. */}
          <h2 className="text-sm font-semibold text-white">{site.hideStreet ? "Based in" : "Address"}</h2>
          <address className="mt-4 text-[0.9375rem] leading-relaxed not-italic text-white/65">
            {(site.hideStreet ? [address.locality, address.region] : [address.street, address.locality, address.region, address.postcode])
              .filter(Boolean)
              .map((line, i, all) => (
                <span key={line} className="block">
                  {line}
                  {i < all.length - 1 ? "," : ""}
                </span>
              ))}
          </address>
          <h2 className="mt-8 text-sm font-semibold text-white">{site.content.footer.callTitle}</h2>
          <a href={site.phoneHref} className="mt-3 block text-[0.9375rem] text-white/65 transition-colors hover:text-white">
            {site.phone}
          </a>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-white">Quick links</h2>
          <ul className="mt-4 space-y-2.5 text-[0.9375rem] text-white/65">
            {site.nav.services.slice(0, 5).map((s) => (
              <li key={s.slug}>
                <Link href={`/services/${s.slug}`} className="transition-colors hover:text-white">
                  {s.name.replace("Air Conditioning ", "")}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/contact" className="transition-colors hover:text-white">
                Contact Us
              </Link>
            </li>
          </ul>
        </div>

        <div>
          <h2 className="text-sm font-semibold text-white">Information</h2>
          <ul className="mt-4 space-y-2.5 text-[0.9375rem] text-white/65">
            {info.map((l) => (
              <li key={`${l.label}-${l.href}`}>
                <Link href={l.href} className="transition-colors hover:text-white">
                  {l.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div>
          {copy.payments.length > 0 && (
            <>
              <h2 className="text-sm font-semibold text-white">We accept</h2>
              <ul className="mt-4 flex flex-wrap gap-2">
                {copy.payments.map((m) => (
                  <li key={m} className={`grid h-8 min-w-14 place-items-center rounded-md px-2.5 text-xs font-extrabold ${PAYMENT_BADGES[m].cls}`}>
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
              className="mt-6 inline-flex h-11 w-full max-w-72 items-center justify-center rounded-full bg-white/10 text-[0.9375rem] font-semibold ring-1 ring-white/15 transition-colors ring-inset hover:bg-white/15"
            >
              {copy.paymentLink.label}
            </Link>
          )}
          {social.some(([k]) => isIconName(k)) && (
            <>
              <h2 className="mt-8 text-sm font-semibold text-white">Follow us</h2>
              <ul className="mt-4 flex gap-2">
                {social.map(([key, href]) =>
                  isIconName(key) ? (
                    <li key={key}>
                      <a
                        href={href}
                        aria-label={`${site.name} on ${socialLabels[key] ?? key}`}
                        rel="noopener me"
                        target="_blank"
                        className="grid size-10 place-items-center rounded-full bg-white/[0.06] text-white ring-1 ring-white/10 transition-colors ring-inset hover:bg-white/15"
                      >
                        <Icon name={key} className="size-4" />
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
        <Container className="relative border-t border-white/[0.08] py-8">
          <nav aria-label="Areas we cover">
            <h2 className="text-sm font-semibold text-white">Areas we cover</h2>
            <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/65">
              {site.nav.areas.map((a) => (
                <li key={a.slug}>
                  <Link href={`/areas/${a.slug}`} className="transition-colors hover:text-white">
                    Air conditioning {a.name}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </Container>
      )}

      <div className="relative border-t border-white/[0.08] text-center text-white/55">
        {/* Bottom padding clears the mobile call/quote bar and the floating chat button. */}
        <Container className="space-y-3 pt-7 pb-40 text-sm leading-relaxed sm:pb-24 lg:pb-8">
          {copy.legalNote && <p>{copy.legalNote.replaceAll("{legalName}", site.legalName)}</p>}
          {site.company && (
            <p>
              {site.legalName} is registered in {registeredIn(site.company.number)}, company number {site.company.number}. Registered office:{" "}
              {site.company.registeredOffice}.
            </p>
          )}
          <p className="text-white/70">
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
