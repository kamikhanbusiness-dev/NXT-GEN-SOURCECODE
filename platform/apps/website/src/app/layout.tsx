import { Suspense } from "react";
import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { getAreas, getSite, getSitemap } from "@/lib/cms/queries";
import { SiteProvider } from "@/components/site/SiteProvider";
import { Header, MobileCtaBar } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { RevealObserver } from "@/components/layout/RevealObserver";
import { ChatWidget } from "@/components/interactive/ChatWidget";
import { PreviewBanner } from "@/components/site/PreviewBanner";
import { JsonLd } from "@/components/seo/JsonLd";
import "./globals.css";
import { cn } from "@/lib/utils";

// Variable fonts: one file each covers every weight. Inter (body) uses its optical-size axis so
// small text stays crisp; Plus Jakarta Sans (headings) is a sleek geometric display face.
const inter = Inter({ variable: "--font-inter", subsets: ["latin"], axes: ["opsz"], display: "swap" });
const jakarta = Plus_Jakarta_Sans({ variable: "--font-jakarta", subsets: ["latin"], display: "swap" });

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
async function businessJsonLd() {
  const [site, areas, sitemap] = await Promise.all([getSite(), getAreas(), getSitemap()]);
  const { address } = site;
  // Only towns whose page is indexable (in the sitemap): a noindex town isn't confirmed coverage yet.
  const listed = new Set(sitemap.map((e) => e.path));
  const logo = site.logoUrl || `${site.url}/brand/logo-stacked.jpg`;
  const sameAs = Object.values(site.social ?? {}).filter((v): v is string => !!v && isProfileUrl(v));
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "HVACBusiness",
        "@id": `${site.url}/#business`,
        name: site.name,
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
        areaServed: areas.filter((a) => listed.has(`/areas/${a.slug}`)).map((a) => ({ "@type": "Place", name: a.name })),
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
        inLanguage: "en-GB",
        publisher: { "@id": `${site.url}/#business` },
      },
    ],
  };
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const [site, jsonLd] = await Promise.all([getSite(), businessJsonLd()]);
  return (
    <html lang="en-GB" className={cn(inter.variable, jakarta.variable)}>
      <body className="flex min-h-dvh flex-col">
        <a
          href="#main"
          className="sr-only z-50 rounded-full bg-navy-900 px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
        >
          Skip to content
        </a>
        <JsonLd data={jsonLd} />
        <SiteProvider site={site}>
          <Header />
          <main id="main" className="flex-1">
            {children}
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
        {site.ga4MeasurementId && (
          <>
            <Script src={`https://www.googletagmanager.com/gtag/js?id=${site.ga4MeasurementId}`} strategy="afterInteractive" />
            <Script id="ga4" strategy="afterInteractive">
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}gtag('js',new Date());gtag('config',${JSON.stringify(site.ga4MeasurementId)});`}
            </Script>
          </>
        )}
      </body>
    </html>
  );
}
