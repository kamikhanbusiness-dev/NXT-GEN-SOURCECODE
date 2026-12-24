import Link from "next/link";
import { firstParagraph } from "@/components/blocks/PlainTextBody";
import type { Block } from "@nxtgen/landing-page-contract";
import type { SiteView } from "@/lib/cms/site-view";
import { getAreas, getFaqs, getPosts, getServices, getStatistics, getTestimonials } from "@/lib/cms/queries";
import { formatFrom, serviceIcon } from "@/lib/cms/format";
import { Icon, type IconName } from "@/components/ui/icon";
import { ButtonLink, Container, SectionHeading, revealDelay } from "@/components/ui/primitives";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Scene, type SceneName } from "@/components/illustrations/Scenes";
import { CountUp } from "@/components/interactive/CountUp";
import { ReviewSlider } from "@/components/interactive/ReviewSlider";
import { ContactForm } from "@/components/forms/ContactForm";
import { JsonLd } from "@/components/seo/JsonLd";
import { BlurFade } from "@/components/magicui/blur-fade";
import { Emphasis, fillRating } from "./shared";
import { CmsImage } from "@/components/ui/cms-image";

type B<T extends Block["type"]> = Extract<Block, { type: T }>;

/** Navy band of headline figures, managed under Content → Statistics. */
export async function StatsBlock({ block }: { block: B<"stats"> }) {
  const stats = (await getStatistics()).filter((s) => s.value !== null);
  if (stats.length === 0) return null;
  return (
    <section id={block.anchor} className="relative overflow-hidden bg-navy-900 py-16 text-white">
      <div className="absolute -top-20 -right-20 size-80 rounded-full bg-accent-600/20 blur-2xl" aria-hidden="true" />
      <div className="absolute -bottom-24 -left-16 size-80 rounded-full bg-brand-400/20 blur-2xl" aria-hidden="true" />
      <Container className="relative grid grid-cols-2 gap-8 lg:grid-cols-4">
        {stats.map((s, i) => (
          <div key={s.key} data-reveal="up" style={revealDelay(i * 100)} className="text-center">
            <p className="font-display text-5xl font-extrabold text-white sm:text-6xl">
              <CountUp to={s.value ?? 0} decimals={s.decimals} prefix={s.prefix} suffix={s.suffix} />
            </p>
            <p className="mt-2 text-lg font-medium text-brand-300">{s.label}</p>
          </div>
        ))}
      </Container>
    </section>
  );
}

/** Cards for each active service, linking to its own page. */
export async function ServicesBlock({ block }: { block: B<"services"> }) {
  const services = (await getServices()).filter((s) => !block.featuredOnly || s.isFeatured);
  if (services.length === 0) return null;
  return (
    <section id={block.anchor} className="bg-white py-section">
      <Container>
        <SectionHeading title={<Emphasis text={block.title} />} intro={block.intro || undefined} />
        <ul className="mt-14 flex flex-wrap justify-center gap-7">
          {services.map((s, i) => {
            const from = formatFrom(s.fromPriceMinor, s.currency);
            return (
              <li key={s.slug} className="w-full sm:w-[calc(50%-0.875rem)] lg:w-[calc((100%-3.5rem)/3)]">
                <BlurFade inView direction="up" offset={14} delay={(i % 3) * 0.08} className="h-full">
                <Link
                  href={`/services/${s.slug}`}
                  className="group block h-full rounded-card focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-400"
                >
                  <Card data-spotlight className="h-full gap-0 rounded-card bg-white p-7 text-base shadow-soft ring-1 ring-navy-900/6 transition-[translate,box-shadow] duration-300 group-hover:-translate-y-1.5 group-hover:shadow-lift has-data-[slot=card-footer]:pb-7 sm:p-8 sm:has-data-[slot=card-footer]:pb-8">
                    <span className="grid size-14 place-items-center rounded-2xl bg-ice-200 text-accent-600 ring-1 ring-navy-900/5 transition-[background-color,color,rotate,scale] duration-300 group-hover:scale-105 group-hover:rotate-[-4deg] group-hover:bg-accent-600 group-hover:text-white">
                      <Icon name={serviceIcon(s.icon)} className="size-7" strokeWidth={1.6} />
                    </span>
                    <CardHeader className="mt-6 gap-2.5 px-0">
                      <CardTitle>
                        <h3 className="font-display text-2xl font-bold">{s.name}</h3>
                      </CardTitle>
                      <CardDescription className="text-[1.0625rem] leading-relaxed text-ink/80">{s.summary}</CardDescription>
                    </CardHeader>
                    <CardFooter className="mt-auto justify-between rounded-none border-0 bg-transparent px-0 pt-6 pb-0">
                      {from ? (
                        <span className="text-base text-ink/75">
                          From <span className="font-bold text-navy-900">{from}</span>
                        </span>
                      ) : (
                        <span />
                      )}
                      <span className="flex items-center gap-2 font-bold text-accent-700">
                        More
                        <span className="grid size-9 place-items-center rounded-full bg-accent-600/10 transition-colors duration-300 group-hover:bg-accent-600 group-hover:text-white">
                          <Icon name="arrowRight" className="size-4 transition-transform duration-300 group-hover:translate-x-0.5" />
                        </span>
                      </span>
                    </CardFooter>
                  </Card>
                </Link>
                </BlurFade>
              </li>
            );
          })}
        </ul>
      </Container>
    </section>
  );
}

/** Every active service as an alternating split section (services page). Section ids = service slugs. */
export async function ServiceDetailsBlock({ block }: { block: B<"service_details"> }) {
  const services = await getServices();
  return (
    <div id={block.anchor}>
      {services.map((s, i) => {
        const reverse = i % 2 === 1;
        const from = formatFrom(s.fromPriceMinor, s.currency);
        return (
          <section key={s.slug} id={s.slug} className={`overflow-hidden py-section ${i % 2 ? "bg-ice" : "bg-white"}`}>
            <Container className={`grid items-center gap-12 lg:gap-16 ${reverse ? "lg:grid-cols-[1fr_1.35fr]" : "lg:grid-cols-[1.35fr_1fr]"}`}>
              <div data-reveal={reverse ? "right" : "left"} className={reverse ? "lg:order-2" : ""}>
                <h2 className="font-display text-[2.25rem] leading-[1.12] font-extrabold tracking-tight sm:text-5xl">{s.name}</h2>
                <div className="mt-6 space-y-6 text-lg leading-relaxed text-ink/75">
                  <p>{s.description || s.summary}</p>
                  {s.benefits.length > 0 && (
                    <ul className="grid gap-3 sm:grid-cols-2">
                      {s.benefits.map((b) => (
                        <li key={b} className="flex items-start gap-3 text-base text-ink/85">
                          <span className="mt-1 grid size-5 shrink-0 place-items-center rounded-md bg-secondary text-white">
                            <Icon name="check" className="size-3" strokeWidth={3} />
                          </span>
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}
                  {from && (
                    <p className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-1.5 text-sm font-medium text-ink/75 shadow-xs ring-1 ring-navy-900/10">
                      Prices from <span className="font-semibold text-navy-900 tabular-nums">{from}</span>
                    </p>
                  )}
                </div>
                <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                  <ButtonLink href="/get-a-quote" size="lg" icon="arrowRight">
                    Get a quote
                  </ButtonLink>
                  <ButtonLink href={`/services/${s.slug}`} variant="secondary" size="lg">
                    Learn more<span className="sr-only"> about {s.name.toLowerCase()}</span>
                  </ButtonLink>
                </div>
              </div>
              <div data-reveal={reverse ? "left" : "right"} className={reverse ? "lg:order-1" : ""}>
                <Scene name={s.scene as SceneName} />
              </div>
            </Container>
          </section>
        );
      })}
    </div>
  );
}

export async function ReviewsBlock({ block, site }: { block: B<"reviews">; site: SiteView }) {
  const testimonials = await getTestimonials();
  if (testimonials.length === 0) return null;
  const reviews = testimonials.map((t) => ({
    name: t.authorName,
    location: t.location,
    text: t.quote,
    job: t.authorTitle,
  }));
  const intro = fillRating(block.intro, site);
  return (
    <section id={block.anchor} className="bg-ice py-section">
      <Container className="max-w-5xl">
        <SectionHeading title={<Emphasis text={block.title} />} intro={intro || undefined} />
        <div data-reveal="zoom" className="mt-12">
          <ReviewSlider reviews={reviews} />
        </div>
      </Container>
    </section>
  );
}

/** FAQs (all, or one category) as an accordion, plus FAQPage structured data for rich results. */
export async function FaqBlock({ block, site }: { block: B<"faq">; site: SiteView }) {
  const list = await getFaqs(block.category || undefined);
  return <FaqSection id={block.anchor} title={block.title} intro={block.intro} list={list} site={site} />;
}

export function FaqSection({
  id,
  title,
  intro,
  list,
  site,
}: {
  id?: string;
  title: string;
  intro?: string;
  list: { q: string; a: string }[];
  site: SiteView;
}) {
  if (list.length === 0) return null;
  return (
    <section id={id} className="bg-ice py-section">
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: list.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
        }}
      />
      <Container className="grid gap-12 lg:grid-cols-[1fr_1.5fr] lg:gap-16">
        <div>
          <SectionHeading align="left" title={<Emphasis text={title} />} intro={intro || undefined} />
          <div className="mt-8 flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
            <ButtonLink href="/get-a-quote">Get a quote</ButtonLink>
            <ButtonLink href={site.phoneHref} variant="secondary">
              Call {site.phone}
            </ButtonLink>
          </div>
        </div>
        <BlurFade inView direction="up" offset={12} delay={0.1}>
        <Accordion type="single" collapsible defaultValue="faq-0" className="gap-3">
          {list.map((f, i) => (
            <AccordionItem
              key={f.q}
              value={`faq-${i}`}
              data-spotlight
              className="rounded-2xl bg-white px-6 ring-1 ring-navy-900/6 transition-shadow not-last:border-b-0 data-[state=open]:shadow-soft"
            >
              <AccordionTrigger className="items-center gap-4 py-5 font-display text-lg font-bold text-navy-900 hover:no-underline **:data-[slot=accordion-trigger-icon]:size-6 **:data-[slot=accordion-trigger-icon]:text-accent-600">
                {f.q}
              </AccordionTrigger>
              <AccordionContent forceMount className="pb-6 text-lg leading-relaxed text-ink/75">
                {f.a}
              </AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        </BlurFade>
      </Container>
    </section>
  );
}

/** Service-area cards (towns, drive time, highlights, postcodes), each linking to its local page. */
export async function AreasBlock({ block }: { block: B<"areas"> }) {
  // Noindex towns aren't confirmed coverage yet: their pages still work, but they aren't advertised here.
  const areas = (await getAreas()).filter((a) => !a.noindex);
  if (areas.length === 0) return null;
  return (
    <section id={block.anchor} className="bg-white py-section">
      <Container>
        <SectionHeading title={<Emphasis text={block.title} />} intro={block.intro || undefined} />
        <ul className="mt-14 grid gap-7 md:grid-cols-2 lg:grid-cols-3">
          {areas.map((a, i) => (
            <li key={a.slug} id={a.slug} data-reveal="pop" style={revealDelay((i % 3) * 110)} className="group scroll-mt-40">
              <Link
                href={`/areas/${a.slug}`}
                className="block h-full rounded-2xl focus-visible:ring-4 focus-visible:ring-ring/60 focus-visible:outline-none"
              >
                <Card data-spotlight className="h-full gap-0 rounded-2xl bg-white p-7 text-base shadow-xs ring-navy-900/[0.08] transition-[translate,box-shadow] duration-300 group-target:ring-2 group-target:ring-secondary group-hover:-translate-y-1 group-hover:shadow-lift">
                  <div className="flex items-center gap-4">
                    <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-white text-accent-600 shadow-xs transition-colors duration-300 group-hover:border-accent-600 group-hover:bg-accent-600 group-hover:text-white">
                      <Icon name="mapPin" className="size-5" />
                    </span>
                    <div>
                      <CardTitle>
                        <h2 className="font-display text-xl font-semibold tracking-[-0.01em] text-navy-900">{a.name}</h2>
                      </CardTitle>
                      {a.driveTime && (
                        <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted-foreground">
                          <Icon name="clock" className="size-3.5" /> {a.driveTime}
                        </p>
                      )}
                    </div>
                  </div>
                  <p className="mt-5 flex-1 text-[0.9375rem] leading-relaxed text-ink/75">{firstParagraph(a.intro)}</p>
                  {a.highlights.length > 0 && (
                    <ul className="mt-5 space-y-2">
                      {a.highlights.map((h) => (
                        <li key={h} className="flex items-center gap-2.5 text-[0.9375rem] font-medium text-navy-900">
                          <Icon name="check" className="size-4 text-secondary" strokeWidth={2.75} /> {h}
                        </li>
                      ))}
                    </ul>
                  )}
                  {a.postcodePrefixes.length > 0 && (
                    <div className="mt-6 flex flex-wrap gap-1.5 border-t border-navy-900/[0.06] pt-5">
                      {a.postcodePrefixes.map((p) => (
                        <Badge key={p} variant="outline" className="h-6 border-navy-900/10 bg-slate-50 px-2 font-mono text-xs font-semibold text-navy-900">
                          {p}
                        </Badge>
                      ))}
                    </div>
                  )}
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/** Contact cards from Site settings + the enquiry form. */
export function ContactBlock({ block, site }: { block: B<"contact">; site: SiteView }) {
  const cards: { icon: IconName; label: string; value: string; href?: string }[] = [
    { icon: "phone", label: "Call us today", value: site.phone, href: site.phoneHref },
    { icon: "mail", label: "Email us", value: site.email, href: `mailto:${site.email}` },
    ...(site.addressLine ? [{ icon: "mapPin" as const, label: site.hideStreet ? "Based in" : "Visit us", value: site.addressLine }] : []),
    ...(block.showHours && site.openingHours.length
      ? [{ icon: "clock" as const, label: "Opening hours", value: site.openingHours.map((h) => `${h.days}: ${h.hours}`).join(" · ") }]
      : []),
  ];
  return (
    <section id={block.anchor} className="bg-white py-section">
      <Container className={block.showForm ? "grid gap-12 lg:grid-cols-[1fr_1.5fr]" : "max-w-2xl"}>
        <ul className="space-y-4">
          {cards.map((c, i) => {
            const body = (
              <>
                <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-border bg-white text-accent-600 shadow-xs transition-colors duration-300 group-hover:border-accent-600 group-hover:bg-accent-600 group-hover:text-white">
                  <Icon name={c.icon} className="size-5" />
                </span>
                <span>
                  <span className="block text-sm text-muted-foreground">{c.label}</span>
                  <span className="block font-semibold text-navy-900">{c.value}</span>
                </span>
              </>
            );
            const cls = "group flex items-center gap-4 rounded-2xl bg-white p-4 shadow-xs ring-1 ring-navy-900/[0.08] transition-[translate,box-shadow]";
            return (
              <li key={c.label} data-reveal="left" style={revealDelay(i * 90)}>
                {c.href ? (
                  <a href={c.href} data-spotlight className={`${cls} hover:-translate-y-0.5 hover:shadow-soft`}>
                    {body}
                  </a>
                ) : (
                  <div className={cls}>{body}</div>
                )}
              </li>
            );
          })}
        </ul>

        {block.showForm && (
          <Card id="enquiry-form" data-reveal="right" className="scroll-mt-28 gap-0 rounded-2xl py-0 text-base shadow-panel ring-navy-900/[0.07]">
            <CardHeader className="gap-1.5 border-b border-navy-900/[0.06] bg-slate-50/70 px-6 py-5 sm:px-8 [.border-b]:pb-5">
              <CardTitle>
                <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-navy-900">
                  <Emphasis text={block.title} />
                </h2>
              </CardTitle>
              {block.intro && <CardDescription className="text-base">{block.intro}</CardDescription>}
            </CardHeader>
            <CardContent className="px-6 py-6 sm:px-8 sm:py-7">
              <ContactForm />
            </CardContent>
          </Card>
        )}
      </Container>
    </section>
  );
}

const covers: SceneName[] = ["remote", "outdoor", "angled", "office", "service", "van"];
const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });

/** Latest published posts; a friendly empty state until the first one goes live. */
export async function PostsBlock({ block }: { block: B<"posts"> }) {
  const { items } = await getPosts(block.limit);
  return (
    <section id={block.anchor} className="bg-white py-section">
      <Container>
        {(block.title || block.intro) && <SectionHeading title={<Emphasis text={block.title} />} intro={block.intro || undefined} />}
        {items.length === 0 ? (
          <p data-reveal="up" className="mx-auto mt-12 max-w-xl rounded-2xl bg-muted p-10 text-center text-lg text-ink/80">
            Our first guides are on the way. In the meantime, call us or request a quote and our engineers will answer any question.
          </p>
        ) : (
          <ul className="mt-14 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((p, i) => (
              <li key={p.slug} data-reveal="pop" style={revealDelay((i % 3) * 110)}>
                <Link
                  href={`/blog/${p.slug}`}
                  className="group block h-full rounded-2xl focus-visible:ring-4 focus-visible:ring-ring/60 focus-visible:outline-none"
                >
                  <Card className="h-full gap-0 rounded-2xl bg-muted py-0 text-base ring-0 transition-all duration-300 group-hover:-translate-y-1.5 group-hover:bg-white group-hover:shadow-xl">
                    <div className="relative">
                      {p.coverUrl ? (
                        <CmsImage
                          src={p.coverUrl}
                          alt={p.coverAlt}
                          width={800}
                          height={600}
                          sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                          className="aspect-[4/3] w-full rounded-t-2xl object-cover"
                        />
                      ) : (
                        <Scene name={covers[i % covers.length]} />
                      )}
                      {p.category && <Badge className="absolute top-4 left-4 h-8 px-4 text-sm font-bold uppercase">{p.category}</Badge>}
                    </div>
                    <div className="flex flex-1 flex-col p-7">
                      <CardTitle>
                        <h3 className="font-display text-xl leading-snug font-bold">{p.title}</h3>
                      </CardTitle>
                      <p className="mt-3 flex-1 text-lg text-ink/80">{p.excerpt}</p>
                      <p className="mt-6 flex items-center justify-between text-ink/70">
                        <span className="flex items-center gap-1.5">
                          <Icon name="clock" className="size-4" /> {p.readingMinutes} min read
                        </span>
                        {p.publishedAt && <time dateTime={p.publishedAt}>{dateFmt.format(new Date(p.publishedAt))}</time>}
                      </p>
                    </div>
                  </Card>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Container>
    </section>
  );
}
