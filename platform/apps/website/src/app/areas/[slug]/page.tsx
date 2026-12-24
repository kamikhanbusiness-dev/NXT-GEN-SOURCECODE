import Link from "next/link";
import { notFound } from "next/navigation";
import { getArea, getAreas, getFaqs, getProjects, getSite } from "@/lib/cms/queries";
import { buildMetadata } from "@/lib/cms/metadata";
import { serviceIcon } from "@/lib/cms/format";
import { Icon } from "@/components/ui/icon";
import { Container, SectionHeading, revealDelay } from "@/components/ui/primitives";
import { PlainTextBody, afterFirstParagraph, firstParagraph } from "@/components/blocks/PlainTextBody";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CoverageMap } from "@/components/illustrations/CoverageMap";
import { DetailHero, breadcrumbJsonLd } from "@/components/blocks/DetailHero";
import { CtaBlock } from "@/components/blocks/ContentBlocks";
import { FaqSection } from "@/components/blocks/DataBlocks";
import { JsonLd } from "@/components/seo/JsonLd";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { CmsImage } from "@/components/ui/cms-image";
import type { PublicProject } from "@nxtgen/landing-page-contract";

/** Local landing page per service area (Content → Service areas): the core of local SEO. */
export async function generateStaticParams() {
  return (await getAreas()).map((a) => ({ slug: a.slug }));
}

export async function generateMetadata({ params }: PageProps<"/areas/[slug]">) {
  const { slug } = await params;
  const [site, area] = await Promise.all([getSite(), getArea(slug)]);
  if (!area) notFound(); // real 404 status for crawlers (metadata is blocking for bots)
  return buildMetadata(site, {
    path: `/areas/${slug}`,
    title: area.seo.title || `Air Conditioning ${area.name}`,
    description:
      area.seo.description ||
      `Air conditioning installation, servicing and repairs in ${area.name}${area.postcodePrefixes.length ? ` (${area.postcodePrefixes.join(", ")})` : ""}. Get an instant online estimate, then a free survey.`,
    canonical: area.seo.canonical,
    noindex: area.seo.noindex,
  });
}

// No <Suspense> around the content: known slugs (generateStaticParams) prerender with their H1 and copy
// inside <main>, instead of a skeleton that is swapped for hidden streamed HTML (which also shifted the
// footer, CLS 0.30). Unknown slugs never get here: proxy.ts answers them with a 404.
/**
 * Which town page tells each job's story: the linked (indexable) town with the fewest stories so far, in the order
 * jobs are listed, so a job shared by Newark and Grantham goes to one and the next shared job to the other.
 */
function assignStories(projects: PublicProject[], towns: string[]) {
  const count = new Map<string, number>();
  const out = new Map<string, string>();
  for (const p of projects) {
    if (!p.description || !p.images.length) continue;
    const linked = (p.areas ?? []).map((a) => a.slug).filter((t) => towns.includes(t));
    if (!linked.length) continue;
    const pick = linked.reduce((best, t) => ((count.get(t) ?? 0) < (count.get(best) ?? 0) ? t : best));
    out.set(p.slug, pick);
    count.set(pick, (count.get(pick) ?? 0) + 1);
  }
  return out;
}

const lowerFirst = (t: string) => (/^[A-Z][a-z]/.test(t) && !/^Samsung/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
const listJoin = (items: string[]) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`);

export default function AreaPage({ params }: PageProps<"/areas/[slug]">) {
  return <AreaPageContent params={params} />;
}

async function AreaPageContent({ params }: { params: PageProps<"/areas/[slug]">["params"] }) {
  const { slug } = await params;
  const [site, area, all, localFaqs, projects] = await Promise.all([getSite(), getArea(slug), getAreas(), getFaqs("areas"), getProjects()]);
  if (!area) notFound();
  const summary = all.find((a) => a.slug === slug);
  const nearby = all.filter((a) => a.slug !== slug && !a.noindex).slice(0, 8);
  // Jobs the owner linked to this area (Our work → Area pages), in display order. Real local proof.
  const localWork = projects.filter((p) => p.images.length > 0 && (p.areas ?? []).some((a) => a.slug === slug)).slice(0, 6);
  // Up to two jobs are told in full (their write-up is real, page-specific text); the rest stay as cards. A job
  // linked to several towns is told on one of them only, so neighbouring pages don't repeat the same story.
  const storyArea = assignStories(projects, all.filter((a) => !a.noindex).map((a) => a.slug));
  const stories = localWork.filter((p) => storyArea.get(p.slug) === slug).slice(0, 2);
  const cards = localWork.filter((p) => !stories.includes(p));
  const path = `/areas/${slug}`;
  const localCopy = afterFirstParagraph(area.intro);
  // Questions answered from this area's own data, ahead of the shared local FAQs.
  const ownFaqs: { q: string; a: string }[] = [
    ...(area.postcodePrefixes.length
      ? [
          {
            q: `Do you cover ${area.postcodePrefixes.join(", ")} postcodes?`,
            a: `Yes. We install, service and repair air conditioning across ${area.name}, including ${area.postcodePrefixes.join(", ")}, at the same prices as the rest of our area.`,
          },
        ]
      : []),
    ...(localWork.length
      ? [
          {
            q: `Have you fitted air conditioning near ${area.name}?`,
            a: `Yes. Recent jobs near ${area.name} include ${listJoin(localWork.slice(0, 3).map((p) => `${lowerFirst(p.title)}${p.location ? ` in ${p.location}` : ""}`))}. Photos of each are on our Our Work page.`,
          },
        ]
      : []),
  ];

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "Service",
            name: `Air conditioning in ${area.name}`,
            serviceType: "Air conditioning installation, servicing and repair",
            url: `${site.url}${path}`,
            provider: { "@id": `${site.url}/#business` },
            // Place, not City (several towns aren't cities; postalCode isn't a City property).
            areaServed: { "@type": "Place", name: area.name },
          },
          breadcrumbJsonLd(site.url, [
            { name: "Home", path: "/" },
            { name: "Areas", path: "/areas" },
            { name: area.name, path },
          ]),
        ]}
      />
      <DetailHero
        tone="ice"
        crumbs={[{ label: "Home", href: "/" }, { label: "Areas", href: "/areas" }, { label: area.name }]}
        title={
          <>
            Air Conditioning <em>{area.name}</em>
          </>
        }
        art={
          <div className="overflow-hidden rounded-[1.25rem] shadow-[0_24px_60px_-20px_rgba(28,32,51,0.45)]">
            <div className="aspect-[4/3]">
              <CoverageMap />
            </div>
          </div>
        }
      >
        <p>{firstParagraph(area.intro)}</p>
        <ul className="flex flex-wrap gap-2 pt-2">
          {summary?.driveTime && (
            <li>
              <Badge className="h-8 gap-1.5 bg-white px-3 text-sm font-semibold text-navy-900 ring-1 ring-black/5">
                <Icon name="clock" className="size-4" /> {summary.driveTime}
              </Badge>
            </li>
          )}
          {area.postcodePrefixes.map((p) => (
            <li key={p}>
              <Badge className="h-8 bg-navy-900 px-3 text-sm font-bold text-white">{p}</Badge>
            </li>
          ))}
        </ul>
      </DetailHero>

      {summary && summary.highlights.length > 0 && (
        <section className="bg-white py-16 sm:py-20">
          <Container>
            <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {summary.highlights.map((h, i) => (
                <li key={h} data-reveal="pop" style={revealDelay(i * 90)} className="flex items-center gap-3 rounded-xl bg-white p-4 text-base font-medium text-navy-900 shadow-xs ring-1 ring-navy-900/[0.08]">
                  <span className="grid size-6 shrink-0 place-items-center rounded-md bg-secondary text-white"><Icon name="check" className="size-3.5" strokeWidth={3} /></span> {h}
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {localCopy && (
        <section className={cn("bg-white pb-20 sm:pb-24", !(summary && summary.highlights.length > 0) && "pt-20 sm:pt-24")} aria-labelledby="local-copy">
          <Container>
            <div className="max-w-3xl">
              <h2 id="local-copy" className="font-display text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">
                Air conditioning in {area.name}
              </h2>
              <div className="mt-6 space-y-5 text-lg leading-relaxed text-ink/80">
                <PlainTextBody text={localCopy} />
              </div>
            </div>
          </Container>
        </section>
      )}

      {area.services.length > 0 && (
        <section className="bg-ice py-20 sm:py-28">
          <Container>
            <SectionHeading title={<>Our services in <em>{area.name}</em></>} />
            <ul className="mt-14 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
              {area.services.map((s, i) => (
                <li key={s.slug} data-reveal="up" style={revealDelay((i % 3) * 110)}>
                  <a href={`/services/${s.slug}`} className="group block h-full rounded-2xl focus-visible:ring-4 focus-visible:ring-ring/60 focus-visible:outline-none">
                    <Card className="h-full gap-0 rounded-2xl p-7 text-base ring-0 transition-all group-hover:-translate-y-1 group-hover:shadow-xl">
                      <span className="grid size-14 place-items-center rounded-full bg-brand-100 text-brand-600">
                        <Icon name={serviceIcon(s.icon)} className="size-7" />
                      </span>
                      <CardHeader className="mt-5 gap-2 px-0">
                        <CardTitle>
                          <h3 className="font-display text-xl font-bold">{s.name}</h3>
                        </CardTitle>
                        <CardDescription className="text-base">{s.summary}</CardDescription>
                      </CardHeader>
                      {s.leadTimeDays > 0 && (
                        <p className="mt-4 text-sm font-medium text-ink/70">Typically booked within {s.leadTimeDays} working days</p>
                      )}
                    </Card>
                  </a>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      {localWork.length > 0 && (
        <section className="bg-ice py-20 sm:py-28" aria-labelledby="local-work">
          <Container>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="local-work" className="font-display text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">
                Our recent work near <em className="text-accent-600 not-italic">{area.name}</em>
              </h2>
              <Link href="/our-work" className="inline-flex items-center gap-1.5 text-lg font-semibold text-brand-600 hover:underline">
                See all our work <Icon name="arrowRight" className="size-5" />
              </Link>
            </div>
            <div className="mt-10 space-y-8">
              {stories.map((p) => {
                const cover = p.images[0];
                return (
                  <article key={p.slug} className="grid overflow-hidden rounded-[1.25rem] bg-white shadow-sm ring-1 ring-black/5 md:grid-cols-[1fr_1.2fr]">
                    <div className="relative aspect-[4/3] bg-navy-900 md:aspect-auto md:min-h-80">
                      <CmsImage
                        src={cover.url}
                        alt={cover.alt || p.title}
                        fill
                        sizes="(min-width: 768px) 45vw, 100vw"
                        className="object-cover"
                        style={{ objectPosition: `${cover.focalX}% ${cover.focalY}%` }}
                      />
                    </div>
                    <div className="space-y-4 p-7 sm:p-9">
                      <h3 className="font-display text-2xl font-bold text-navy-900">
                        <Link href={`/our-work/${p.slug}`} className="hover:text-brand-600">
                          {p.title}
                        </Link>
                      </h3>
                      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-ink/70">
                        {p.location && (
                          <span className="inline-flex items-center gap-1.5">
                            <Icon name="mapPin" className="size-4" /> {p.location}
                          </span>
                        )}
                        {p.systemDetails && <span className="text-sm font-medium text-brand-700">{p.systemDetails}</span>}
                      </p>
                      {p
                        .description!.split(/\n{2,}/)
                        .filter(Boolean)
                        .map((para, i) => (
                          <p key={i} className="text-lg leading-relaxed text-ink/80">
                            {para}
                          </p>
                        ))}
                      <Link href={`/our-work/${p.slug}`} className="inline-flex items-center gap-1.5 font-semibold text-brand-700 hover:underline">
                        See the photos <Icon name="arrowRight" className="size-4" />
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
            {cards.length > 0 && (
            <ul className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {cards.map((p, i) => (
                <li key={p.slug} data-reveal="up" style={revealDelay((i % 3) * 110)}>
                  <ProjectCard project={p} detailed />
                </li>
              ))}
            </ul>
            )}
          </Container>
        </section>
      )}

      <FaqSection title="Local *Questions*" intro="Can't find what you're looking for? Our friendly team is happy to help." list={[...ownFaqs, ...localFaqs]} site={site} />

      {nearby.length > 0 && (
        <section className="bg-white pb-20 sm:pb-24">
          <Container>
            <h2 className="font-display text-2xl font-bold">Also covering nearby</h2>
            <ul className="mt-5 flex flex-wrap gap-3">
              {nearby.map((a) => (
                <li key={a.slug}>
                  <a href={`/areas/${a.slug}`} className="flex min-h-11 items-center gap-2 rounded-full bg-ice px-5 font-medium ring-1 ring-black/5 hover:bg-brand-400 hover:text-white">
                    <Icon name="mapPin" className="size-4" /> {a.name}
                  </a>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      <CtaBlock
        site={site}
        block={{
          id: "area-cta",
          type: "cta",
          hidden: false,
          title: `Air con in *${area.name}*?`,
          text: "Same fixed prices and the same friendly team — get your instant quote now.",
          ctas: [
            { label: "Get a quote", href: "/get-a-quote", variant: "primary" },
            { label: "{phone}", href: "{phoneHref}", variant: "dark" },
          ],
        }}
      />
    </>
  );
}
