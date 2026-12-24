import Link from "next/link";
import { cn } from "@/lib/utils";
import { notFound } from "next/navigation";
import { getPosts, getProjects, getService, getServices, getSite } from "@/lib/cms/queries";
import type { PublicProject } from "@nxtgen/landing-page-contract";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { buildMetadata } from "@/lib/cms/metadata";
import { formatFrom } from "@/lib/cms/format";
import { Icon } from "@/components/ui/icon";
import { ButtonLink, Container, SectionHeading, revealDelay } from "@/components/ui/primitives";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Scene, type SceneName } from "@/components/illustrations/Scenes";
import { DetailHero, breadcrumbJsonLd } from "@/components/blocks/DetailHero";
import { CtaBlock } from "@/components/blocks/ContentBlocks";
import { FaqSection } from "@/components/blocks/DataBlocks";
import { JsonLd } from "@/components/seo/JsonLd";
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

/**
 * Repairs and servicing are booked through an enquiry, not the installation estimator (the wizard only
 * prices new systems). Every other service keeps the instant quote.
 */
const enquiryCta: Record<string, { label: string; href: string }> = {
  repairs: { label: "Book a repair", href: "/contact?enquiry=repair#enquiry-form" },
  servicing: { label: "Book a service", href: "/contact?enquiry=servicing#enquiry-form" },
};

/**
 * Real jobs shown on each service page (newest first). Every job so far is a home installation, so installation and
 * home air conditioning show them; commercial shows commercial jobs once there are any; servicing and repairs show
 * none rather than pass installs off as service visits.
 */
/** Advice posts shown on each service page, by post tag (tags are set on the post in the Hub). */
const guideTags: Record<string, string[]> = {
  installation: ["Home air conditioning"],
  domestic: ["Home air conditioning"],
  servicing: ["Servicing"],
  repairs: ["Repairs"],
};

function relatedWork(slug: string, projects: PublicProject[]) {
  const withPhotos = projects.filter((p) => p.images.length > 0);
  const pick =
    slug === "installation"
      ? withPhotos
      : slug === "domestic"
        ? withPhotos.filter((p) => p.category === "Home" || p.service?.slug === "domestic")
        : slug === "commercial"
          ? withPhotos.filter((p) => p.category === "Commercial" || p.service?.slug === "commercial")
          : [];
  return [...pick].sort((a, b) => (b.completedOn ?? "").localeCompare(a.completedOn ?? "")).slice(0, 6);
}

type DescPart = { kind: "h3"; text: string } | { kind: "ul"; items: string[] } | { kind: "p"; text: string };

/**
 * Service description from the Hub, as plain text: a line starting "### " is a subheading, consecutive lines
 * starting "- " are a bullet list, and other text forms paragraphs (a blank line starts a new one).
 */
function parseDescription(text: string): DescPart[] {
  const parts: DescPart[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) parts.push({ kind: "p", text: para.join(" ") });
    para = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) flush();
    else if (line.startsWith("### ")) {
      flush();
      parts.push({ kind: "h3", text: line.slice(4) });
    } else if (line.startsWith("- ")) {
      flush();
      const last = parts.at(-1);
      if (last?.kind === "ul") last.items.push(line.slice(2));
      else parts.push({ kind: "ul", items: [line.slice(2)] });
    } else para.push(line);
  }
  flush();
  return parts;
}

function DescriptionBody({ text }: { text: string }) {
  return (
    <>
      {parseDescription(text).map((part, i) =>
        part.kind === "h3" ? (
          <h3 key={i} className="pt-4 font-display text-2xl font-bold tracking-tight text-navy-900 sm:text-[1.75rem]">
            {part.text}
          </h3>
        ) : part.kind === "ul" ? (
          <ul key={i} className="space-y-2.5">
            {part.items.map((item) => (
              <li key={item} className="flex items-start gap-3">
                <Icon name="check" className="mt-1.5 size-4 shrink-0 text-secondary" strokeWidth={3} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p key={i}>{part.text}</p>
        ),
      )}
    </>
  );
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

// No <Suspense> around the content: known slugs (generateStaticParams) prerender with their H1 and copy
// inside <main>, instead of a skeleton that is swapped for hidden streamed HTML (which also shifted the
// footer, CLS 0.30). Unknown slugs never get here: proxy.ts answers them with a 404.
export default function ServicePage({ params }: PageProps<"/services/[slug]">) {
  return <ServicePageContent params={params} />;
}

async function ServicePageContent({ params }: { params: PageProps<"/services/[slug]">["params"] }) {
  const { slug } = await params;
  const [site, service, all, projects, posts] = await Promise.all([getSite(), getService(slug), getServices(), getProjects(), getPosts(48)]);
  if (!service) notFound();
  const work = relatedWork(slug, projects);
  const wanted = guideTags[slug] ?? [];
  const guides = posts.items.filter((p) => p.tags.some((t) => wanted.includes(t))).slice(0, 3);
  const summary = all.find((s) => s.slug === slug);
  const from = summary ? formatFrom(summary.fromPriceMinor, summary.currency) : null;
  // The service's own photo from the Hub, else the newest related job's cover (real finished work).
  const own = service.media.find((m) => m.kind === "image");
  const jobCover = work[0]?.images[0];
  const image = own ?? (jobCover ? { url: jobCover.url, alt: jobCover.alt || work[0].title } : undefined);
  const path = `/services/${slug}`;
  const booking = enquiryCta[slug];
  const phone = { label: `Call ${site.phone}`, href: site.phoneHref };

  const serviceLd = {
    "@context": "https://schema.org",
    "@type": "Service",
    name: service.name,
    description: service.summary,
    serviceType: service.name,
    url: `${site.url}${path}`,
    provider: { "@id": `${site.url}/#business` },
    ...(image ? { image: image.url } : {}),
    areaServed: [
      ...(site.address.region ? [{ "@type": "AdministrativeArea", name: site.address.region }] : []),
      ...service.areas.map((a) => ({ "@type": "Place", name: a.name })),
    ],
    ...(service.pricing.length
      ? {
          // "From £1,600" with a top of the range is a price range, not a fixed price.
          offers: service.pricing.map((p) => ({
            "@type": "Offer",
            name: p.name,
            priceCurrency: p.currency,
            ...(p.unit === "fixed" && !p.maxAmountMinor
              ? { price: (p.amountMinor / 100).toFixed(2) }
              : {
                  priceSpecification: {
                    "@type": "PriceSpecification",
                    priceCurrency: p.currency,
                    minPrice: (p.amountMinor / 100).toFixed(2),
                    ...(p.maxAmountMinor ? { maxPrice: (p.maxAmountMinor / 100).toFixed(2) } : {}),
                  },
                }),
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
        title={/air ?con/i.test(service.name) ? service.name : `Air Conditioning ${service.name}`}
        {...(booking ? { primary: booking, secondary: phone } : {})}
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
          <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-medium text-ink/75 shadow-xs ring-1 ring-navy-900/10">
            Prices from <span className="font-semibold text-navy-900 tabular-nums">{from}</span>
          </p>
        )}
      </DetailHero>

      <section className="bg-white py-20 sm:py-28">
        <Container className="grid gap-12 lg:grid-cols-[1.35fr_1fr] lg:gap-16">
          <div data-reveal="left" className="space-y-6 text-lg leading-relaxed text-ink/85 sm:text-xl">
            <h2 className="font-display text-[2.25rem] leading-[1.12] font-extrabold tracking-tight text-ink sm:text-5xl">
              About our {service.name.toLowerCase()}
            </h2>
            <DescriptionBody text={service.description || service.summary} />
          </div>
          {service.benefits.length > 0 && (
            <Card data-reveal="right" className="h-fit gap-0 rounded-2xl py-0 text-base shadow-panel ring-navy-900/[0.07]">
              <CardHeader className="border-b border-navy-900/[0.06] bg-slate-50/70 px-6 py-4 [.border-b]:pb-4">
                <CardTitle>
                  <h2 className="font-display text-lg font-semibold text-navy-900">Why choose us</h2>
                </CardTitle>
              </CardHeader>
              <ul className="space-y-3.5 px-6 py-6">
                {service.benefits.map((b) => (
                  <li key={b} className="flex items-start gap-3 text-base text-ink/85">
                    <span className="mt-0.5 grid size-5 shrink-0 place-items-center rounded-md bg-secondary text-white">
                      <Icon name="check" className="size-3" strokeWidth={3} />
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
            <p className="mt-4 text-center">
              <Link href="/air-conditioning-cost" className="font-semibold text-brand-700 underline decoration-brand-700/30 underline-offset-4 hover:decoration-brand-700">
                What changes the price? Read our price guide
              </Link>
            </p>
            <ul className="mt-14 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
              {service.pricing.map((p, i) => (
                <li key={p.tierCode} data-reveal="pop" style={revealDelay((i % 3) * 110)}>
                  <Card
                    data-spotlight
                    className={`h-full gap-0 rounded-2xl py-0 text-base ${p.isDefault ? "shadow-panel ring-2 ring-secondary" : "shadow-xs ring-navy-900/[0.08]"}`}
                  >
                    <CardHeader className="gap-1.5 px-6 pt-6">
                      <div className="flex items-start justify-between gap-3">
                        <CardTitle>
                          <h3 className="font-display text-lg font-semibold text-navy-900">{p.name}</h3>
                        </CardTitle>
                        {p.isDefault && (
                          <Badge variant="outline" className="h-6 shrink-0 border-secondary/25 bg-brand-50 px-2 text-xs font-semibold text-brand-700">
                            Most popular
                          </Badge>
                        )}
                      </div>
                      {p.description && <CardDescription className="text-[0.9375rem]">{p.description}</CardDescription>}
                    </CardHeader>
                    <CardContent className="flex-1 px-6 pt-5 pb-6">
                      <p className="flex flex-wrap items-baseline gap-x-1.5 font-display text-navy-900 tabular-nums">
                        {p.unit === "from" && <span className="text-sm font-medium text-muted-foreground">from</span>}
                        <span className="text-[2rem] leading-none font-bold tracking-[-0.03em]">
                          {formatFrom(p.amountMinor, p.currency)}
                          {p.maxAmountMinor && <span className="text-navy-900/40"> – </span>}
                          {p.maxAmountMinor && formatFrom(p.maxAmountMinor, p.currency)}
                        </span>
                        {unitLabel[p.unit] && p.unit !== "from" && <span className="text-sm font-medium text-muted-foreground">{unitLabel[p.unit]}</span>}
                      </p>
                      {p.features.length > 0 && (
                        <ul className="mt-6 space-y-2.5 border-t border-navy-900/[0.06] pt-5 text-[0.9375rem] text-ink/85">
                          {p.features.map((f) => (
                            <li key={f} className="flex items-center gap-2.5">
                              <Icon name="check" className="size-4 text-secondary" strokeWidth={2.75} /> {f}
                            </li>
                          ))}
                        </ul>
                      )}
                    </CardContent>
                    <CardFooter className="rounded-none border-t border-navy-900/[0.06] bg-slate-50/70 px-6 py-4">
                      <ButtonLink
                        href={booking?.href ?? "/get-a-quote"}
                        variant={p.isDefault ? "primary" : "secondary"}
                        icon="arrowRight"
                        className="w-full"
                      >
                        {booking?.label ?? "Get my exact price"}
                      </ButtonLink>
                    </CardFooter>
                  </Card>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {work.length > 0 && (
        <section className="bg-white py-20 sm:py-24" aria-labelledby="service-work">
          <Container>
            <SectionHeading
              title={<span id="service-work">Recent {service.name.toLowerCase()} jobs</span>}
              intro="Real jobs, photographed when they were finished, with where they are and what was fitted."
            />
            <ul className="mt-12 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {work.map((p, i) => (
                <li key={p.slug} data-reveal="up" style={revealDelay((i % 3) * 110)}>
                  <ProjectCard project={p} detailed />
                </li>
              ))}
            </ul>
            <p className="mt-10 text-center">
              <Link href="/our-work" className="font-semibold text-brand-700 underline decoration-brand-700/30 underline-offset-4 hover:decoration-brand-700">
                See all our work
              </Link>
            </p>
          </Container>
        </section>
      )}

      {guides.length > 0 && (
        <section className={cn("bg-white py-20 sm:py-24", work.length > 0 && "border-t border-black/5")} aria-labelledby="service-guides">
          <Container>
            <SectionHeading title={<span id="service-guides">Guides and advice</span>} />
            <ul className="mx-auto mt-12 flex max-w-5xl flex-wrap justify-center gap-6">
              {guides.map((g) => (
                <li key={g.slug} className="w-full md:w-[calc((100%-3rem)/3)]">
                  <Link
                    href={`/blog/${g.slug}`}
                    className="flex h-full flex-col rounded-2xl bg-ice p-6 ring-1 ring-navy-900/5 transition-shadow ring-inset hover:shadow-md"
                  >
                    <span className="font-display text-xl leading-snug font-bold text-ink">{g.title}</span>
                    <span className="mt-3 text-[0.9375rem] leading-relaxed text-ink/75">{g.excerpt}</span>
                    <span className="mt-auto flex items-center gap-1.5 pt-5 text-sm font-semibold text-brand-700">
                      Read the guide <Icon name="arrowRight" className="size-4" />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {service.areas.length > 0 && (
        <section className="bg-ice py-20 sm:py-24">
          <Container>
            <SectionHeading title={<>Where we offer {service.name.toLowerCase()}</>} />
            <ul className="mt-10 flex flex-wrap justify-center gap-3">
              {service.areas.map((a) => (
                <li key={a.slug}>
                  <a
                    href={`/areas/${a.slug}`}
                    className="flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[0.9375rem] font-medium text-navy-900 shadow-xs ring-1 ring-navy-900/10 transition-colors ring-inset hover:bg-slate-50 hover:ring-navy-900/20"
                  >
                    <Icon name="mapPin" className="size-4 text-accent-600" /> {a.name}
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
            { label: booking?.label ?? "Get a quote", href: booking?.href ?? "/get-a-quote", variant: "primary" },
            { label: "{phone}", href: "{phoneHref}", variant: "dark" },
          ],
        }}
      />
    </>
  );
}
