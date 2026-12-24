import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Inter } from "next/font/google";
import { getAreas, getSite } from "@/lib/cms/queries";
import { SiteProvider } from "@/components/site/SiteProvider";
import { MotionProvider } from "@/components/site/MotionProvider";
import { ScrollProgress } from "@/components/magicui/scroll-progress";
import { Spotlight } from "@/components/site/Spotlight";
import { Header, MobileCtaBar } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { RevealObserver } from "@/components/layout/RevealObserver";
import { ChatWidget } from "@/components/interactive/ChatWidget";
import { PreviewBanner } from "@/components/site/PreviewBanner";
import { MoodCycle } from "@/components/site/MoodCycle";
import { CONSENT_HIDE_SCRIPT, ConsentManager } from "@/components/consent/ConsentManager";
import { JsonLd } from "@/components/seo/JsonLd";
import "./globals.css";
import { cn } from "@/lib/utils";

// Variable fonts: one file each covers every weight. Inter (body) uses its optical-size axis so small text stays
// crisp; Bricolage Grotesque (headings) uses its optical-size axis so big display type tightens up and small headings
// stay open. To try another heading face, swap it here: the rest of the site reads --font-display.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], axes: ["opsz"], display: "swap" });
const display = Bricolage_Grotesque({ variable: "--font-display-face", subsets: ["latin"], axes: ["opsz"], display: "swap" });

/** Bing Webmaster Tools ownership check (the site is also verified there by a DNS CNAME). Public, not a secret. */
const BING_SITE_VERIFICATION = "D109A2C199B8BB991D669B2AEB2869FB";

/** Site-wide defaults from Website → Settings → SEO; each page overrides title/description/canonical. */
export async function generateMetadata(): Promise<Metadata> {
  const site = await getSite();
  return {
    metadataBase: new URL(site.url),
    title: { default: site.titleTemplate.replace("%s", "Air Conditioning Nottingham"), template: site.titleTemplate },
    description: site.description,
    applicationName: site.name,
    openGraph: { type: "website", locale: "en_GB", siteName: site.name },
    twitter: { card: "summary_large_image" },
    formatDetection: { telephone: true, email: true, address: true },
    verification: {
      ...(site.googleSiteVerification ? { google: site.googleSiteVerification } : {}),
      other: { "msvalidate.01": BING_SITE_VERIFICATION },
    },
  };
}

export const viewport: Viewport = { themeColor: "#0b1d36" };

/** A real profile URL, not a bare domain left over from a template (e.g. "https://facebook.com/"). */
const isProfileUrl = (href: string) => {
  try {
    return new URL(href).pathname.replace(/\/+$/, "").length > 0;
  } catch {
    return false;
  }
};

/**
 * LocalBusiness structured data for local SEO, built from Site settings and the service areas.
 * Every optional property is emitted only when Site settings holds a real value, so the markup never
 * shows more than the page does (street hidden for a service-area business, no hours until they're set).
 */
/**
 * Other names people type for the brand (Google uses WebSite.alternateName for the site name in results):
 * the short brand, the domain name, the spoken "next gen", and the legal name if Site settings holds one.
 */
function brandAliases(site: { name: string; legalName?: string | null; url: string }) {
  const domain = new URL(site.url).hostname.replace(/^www\./, "");
  const names = ["NXTGEN", "NXTGEN Air Con", "Next Gen Air Conditioning", domain, site.legalName ?? ""];
  return [...new Set(names.filter((n) => n && n !== site.name))];
}

async function businessJsonLd() {
  const [site, areas] = await Promise.all([getSite(), getAreas()]);
  const { address } = site;
  const logo = site.logoUrl || `${site.url}/brand/logo-stacked.jpg`;
  const sameAs = Object.values(site.social ?? {}).filter((v): v is string => !!v && isProfileUrl(v));
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "HVACBusiness",
        "@id": `${site.url}/#business`,
        name: site.name,
        alternateName: brandAliases(site),
        ...(site.legalName && site.legalName !== site.name ? { legalName: site.legalName } : {}),
        description: site.description,
        url: site.url,
        telephone: site.phoneHref.replace(/^tel:/, ""),
        email: site.email,
        logo,
        image: logo,
        ...(site.foundedYear ? { foundingDate: String(site.foundedYear) } : {}),
        address: {
          "@type": "PostalAddress",
          ...(!site.hideStreet && address.street ? { streetAddress: address.street } : {}),
          ...(address.locality ? { addressLocality: address.locality } : {}),
          ...(address.region ? { addressRegion: address.region } : {}),
          ...(address.postcode ? { postalCode: address.postcode } : {}),
          addressCountry: address.country || "GB",
        },
        ...(site.geo ? { geo: { "@type": "GeoCoordinates", latitude: site.geo.latitude, longitude: site.geo.longitude } } : {}),
        // Every active town is confirmed coverage (Ian, 23 Dec 2026), indexable page or not: a page can stay noindex
        // until it has a local job without hiding the coverage. Plus the county as a whole.
        areaServed: [
          ...(address.region ? [{ "@type": "AdministrativeArea", name: address.region }] : []),
          ...areas.map((a) => ({ "@type": "Place", name: a.name })),
        ],
        ...(site.openingHoursSpec.length
          ? {
              openingHoursSpecification: site.openingHoursSpec.map((o) => ({
                "@type": "OpeningHoursSpecification",
                dayOfWeek: o.days,
                opens: o.opens,
                closes: o.closes,
              })),
            }
          : {}),
        ...(sameAs.length ? { sameAs } : {}),
        // Only when the business chooses to show its rating (Settings → Trust), so the markup always matches the page.
        ...(site.rating
          ? { aggregateRating: { "@type": "AggregateRating", ratingValue: site.rating.value, reviewCount: site.rating.count, bestRating: 5 } }
          : {}),
      },
      {
        "@type": "WebSite",
        "@id": `${site.url}/#website`,
        url: `${site.url}/`,
        name: site.name,
        alternateName: brandAliases(site),
        inLanguage: "en-GB",
        publisher: { "@id": `${site.url}/#business` },
      },
    ],
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [site, jsonLd] = await Promise.all([getSite(), businessJsonLd()]);
  return (
    // suppressHydrationWarning: browser extensions (dark mode, translation, password managers) add classes and
    // attributes to <html> before React loads. It covers this element's own attributes only, not its children.
    <html lang="en-GB" className={cn(inter.variable, display.variable)} suppressHydrationWarning>
      <head>
        {/* Before first paint: hide the prerendered cookie card if the visitor has already chosen. */}
        <script dangerouslySetInnerHTML={{ __html: CONSENT_HIDE_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-navy-900 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <JsonLd data={jsonLd} />
        <ScrollProgress aria-hidden="true" className="h-[3px] from-brand-400 via-(--vibe-glow) to-accent-600" />
        <Spotlight />
        <MoodCycle />
        <SiteProvider site={site}>
          <Header />
          <main id="main" className="flex-1">
            <MotionProvider>{children}</MotionProvider>
          </main>
          <Footer />
          <MobileCtaBar />
          <ChatWidget />
        </SiteProvider>
        <Suspense fallback={null}>
          <PreviewBanner />
        </Suspense>
        {/* Reads the path (URL data) to re-arm reveal animations after navigation. */}
        <Suspense fallback={null}>
          <RevealObserver />
        </Suspense>
        {/* First-touch attribution, cookie banner and Google Analytics (loads only after "Accept"). */}
        <ConsentManager measurementId={site.ga4MeasurementId} />
      </body>
    </html>
  );
}
