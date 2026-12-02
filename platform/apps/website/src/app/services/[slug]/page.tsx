import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getService, getServices, getSite } from "@/lib/cms/queries";
import { buildMetadata } from "@/lib/cms/metadata";
import { formatFrom } from "@/lib/cms/format";
import { Icon } from "@/components/ui/icon";
import { Container, SectionHeading, revealDelay } from "@/components/ui/primitives";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Scene, type SceneName } from "@/components/illustrations/Scenes";
import { DetailHero, breadcrumbJsonLd } from "@/components/blocks/DetailHero";
import { CtaBlock } from "@/components/blocks/ContentBlocks";
import { FaqSection } from "@/components/blocks/DataBlocks";
import { JsonLd } from "@/components/seo/JsonLd";
import { PageFallback } from "@/components/blocks/PageFallback";
import { CmsImage } from "@/components/ui/cms-image";

/** One landing page per active service (Content → Services), prerendered and refreshed on publish. */
export async function generateStaticParams() {
  return (await getServices()).map((s) => ({ slug: s.slug }));
}

export async function generateMetadata({ params }: PageProps<"/services/[slug]">) {
  const { slug } = await params;
  const [site, service] = await Promise.all([getSite(), getService(slug)]);
  if (!service) notFound(); // real 404 status for crawlers (metadata is blocking for bots)
  return buildMetadata(site, {
    path: `/services/${slug}`,
    title: service.seo.title || `${service.name} Nottingham`,
    description: service.seo.description || service.summary,
    ogImage: service.seo.ogImage || service.media.find((m) => m.kind === "image")?.url,
    canonical: service.seo.canonical,
    noindex: service.seo.noindex,
  });
}

const unitLabel: Record<string, string> = {
  fixed: "",
  from: "from",
  per_unit: "per unit",
  per_hour: "per hour",
  per_day: "per day",
  per_kw: "per kW",
  per_room: "per room",
};

// Route params are request data: read inside <Suspense> so every slug shares one prerendered shell,
// while known slugs (generateStaticParams) are still fully prerendered.
export default function ServicePage({ params }: PageProps<"/services/[slug]">) {
  return (
    <Suspense fallback={<PageFallback />}>
      <ServicePageContent params={params} />
    </Suspense>
  );
}

async function ServicePageContent({ params }: { params: PageProps<"/services/[slug]">["params"] }) {
  const { slug } = await params;
  const [site, service, all] = await Promise.all([getSite(), getService(slug), getServices()]);
  if (!service) notFound();
  const summary = all.find((s) => s.slug === slug);
  const from = summary ? formatFrom(summary.fromPriceMinor, summary.currency) : null;
  const image = service.media.find((m) => m.kind === "image");
  const path = `/services/${slug}`;

  const serviceLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: service.summary,
    serviceType: service.name,
    url: `${site.url}${path}`,
    provider: { "@id": `${site.url}/#business` },
    areaServed: service.areas.map((a) => ({ "@type": "City", name: a.name })),
    ...(service.pricing.length
      ? {
          offers: service.pricing.map((p) => ({
            "@type": "Offer",
            name: p.name,
            priceCurrency: p.currency,
            price: (p.amountMinor / 100).toFixed(2),
          })),
        }
      : {}),
  };

  return (
    <>
      <JsonLd
        data={[
          serviceLd,
          breadcrumbJsonLd(site.url, [
            { name: "Home", path: "/" },
            { name: "Services", path: "/services" },
            { name: service.name, path },
          ]),
        ]}
      />
      <DetailHero
        crumbs={[{ label: "Home", href: "/" }, { label: "Services", href: "/services" }, { label: service.name }]}
        title={service.name}
        art={
          image ? (
            <CmsImage
              src={image.url}
              alt={image.alt}
              width={1200}
              height={900}
              priority
              sizes="(min-width: 1024px) 45vw, 100vw"
              className="h-auto w-full rounded-[1.25rem] object-cover shadow-[0_24px_60px_-20px_rgba(28,32,51,0.45)]"
            />
          ) : (
            <Scene name={(summary?.scene ?? "remote") as SceneName} />
          )
        }
      >
        <p>{service.summary}</p>
        {from && (
          <p className="inline-flex items-center gap-2 rounded-full bg-navy-900 px-5 py-2 text-base font-bold text-white">
            Prices from <span className="text-brand-300">{from}</span>
          </p>
        )}
      </DetailHero>

      <section className="bg-white py-20 sm:py-28">
        <Container className="grid gap-12 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
          <div data-reveal="left" className="space-y-6 text-lg leading-relaxed text-ink/85 sm:text-xl">
            <h2 className="font-display text-[2.25rem] leading-[1.12] font-extrabold tracking-tight text-ink sm:text-5xl">
              About our {service.name.toLowerCase()}
            </h2>
            {(service.description || service.summary).split(/\n{2,}/).map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
          {service.benefits.length > 0 && (
            <Card data-reveal="right" className="h-fit gap-0 rounded-2xl bg-ice p-8 text-base ring-0">
              <CardTitle>
                <h2 className="font-display text-2xl font-bold">Why choose us</h2>
              </CardTitle>
              <ul className="mt-6 space-y-4">
                {service.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-3 text-lg">
                    <span className="mt-1 grid size-6 shrink-0 place-items-center rounded-full bg-accent-600 text-white">
                      <Icon name="check" className="size-3.5" strokeWidth={3} />
                    </span>
                    {b}
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </Container>
      </section>

      {service.pricing.length > 0 && (
        <section className="bg-ice py-20 sm:py-28">
          <Container>
            <SectionHeading title={<>Prices</>} intro="Fixed, transparent pricing. Your engineer confirms the final price at a free survey." />
            <ul className="mt-14 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
              {service.pricing.map((p, i) => (
                <li key={p.tierCode} data-reveal="pop" style={revealDelay((i % 3) * 110)}>
                  <Card className={`h-full gap-0 rounded-2xl p-8 text-base ring-0 ${p.isDefault ? "ring-2 ring-brand-400" : ""}`}>
                    <CardHeader className="gap-2 px-0">
                      {p.isDefault && <Badge className="w-fit">Most popular</Badge>}
                      <CardTitle>
                        <h3 className="font-display text-2xl font-bold">{p.name}</h3>
                      </CardTitle>
                      {p.description && <CardDescription className="text-base">{p.description}</CardDescription>}
                    </CardHeader>
                    <p className="mt-4 font-display text-4xl font-extrabold text-navy-900">
                      {p.unit === "from" && <span className="mr-1 text-lg font-semibold text-ink/70">from</span>}
                      {formatFrom(p.amountMinor, p.currency)}
                      {p.maxAmountMinor && <> – {formatFrom(p.maxAmountMinor, p.currency)}</>}
                      {unitLabel[p.unit] && p.unit !== "from" && <span className="ml-1 text-lg font-semibold text-ink/70">{unitLabel[p.unit]}</span>}
                    </p>
                    {p.features.length > 0 && (
                      <ul className="mt-6 space-y-2">
                        {p.features.map((f) => (
                          <li key={f} className="flex items-center gap-2">
                            <Icon name="check" className="size-5 text-brand-500" strokeWidth={3} /> {f}
                          </li>
                        ))}
                      </ul>
                    )}
                  </Card>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {service.areas.length > 0 && (
        <section className="bg-white py-20 sm:py-24">
          <Container>
            <SectionHeading title={<>Where we offer {service.name.toLowerCase()}</>} />
            <ul className="mt-10 flex flex-wrap justify-center gap-3">
              {service.areas.map((a) => (
                <li key={a.slug}>
                  <a
                    href={`/areas/${a.slug}`}
                    className="flex min-h-11 items-center gap-2 rounded-full bg-[#f7f8fa] px-5 text-base font-medium text-navy-900 ring-1 ring-black/5 transition-all hover:-translate-y-0.5 hover:bg-brand-400 hover:text-white"
                  >
                    <Icon name="mapPin" className="size-4" /> {a.name}
                  </a>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      <FaqSection title={`${service.name} *questions*`} list={service.faqs.map((f) => ({ q: f.question, a: f.answer }))} site={site} />

      <CtaBlock
        site={site}
        block={{
          id: "service-cta",
          type: "cta",
          hidden: false,
          title: `Ready to book *${service.name.toLowerCase()}*?`,
          text: site.content.serviceCta.text,
          ctas: [
            { label: "Get a quote", href: "/get-a-quote", variant: "primary" },
            { label: "{phone}", href: "{phoneHref}", variant: "dark" },
          ],
        }}
      />
    </>
  );
}
