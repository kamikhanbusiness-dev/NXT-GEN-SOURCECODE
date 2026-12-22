import Link from "next/link";
import type { Block } from "@nxtgen/landing-page-contract";
import type { SiteView } from "@/lib/cms/site-view";
import { Icon } from "@/components/ui/icon";
import { ButtonLink, Container, SectionHeading, revealDelay } from "@/components/ui/primitives";
import { Badge } from "@/components/ui/badge";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { BlockArt, Emphasis, RichText, ctaVariant, resolveCta } from "./shared";

type B<T extends Block["type"]> = Extract<Block, { type: T }>;

const bgs = { white: "bg-white", ice: "bg-ice", grey: "bg-[#f7f8fa]", brand: "bg-brand-400", navy: "bg-navy-900 text-white" } as const;

/** Text + illustration two-column block; the image slides in from its side. */
export function SplitBlock({ block, site }: { block: B<"split">; site: SiteView }) {
  const { reverse } = block;
  return (
    <section id={block.anchor} className={`overflow-hidden py-20 sm:py-28 ${bgs[block.background]}`}>
      <Container className={`grid items-center gap-12 lg:gap-16 ${reverse ? "lg:grid-cols-[1fr_1.35fr]" : "lg:grid-cols-[1.35fr_1fr]"}`}>
        <div data-reveal={reverse ? "right" : "left"} className={reverse ? "lg:order-2" : ""}>
          <h2 className="font-display text-[2.25rem] leading-[1.12] font-extrabold tracking-tight sm:text-5xl [&_em]:text-accent-600 [&_em]:not-italic">
            <Emphasis text={block.title} />
          </h2>
          <div className="mt-7 space-y-6 text-lg leading-relaxed text-ink/85 sm:text-xl">
            <RichText html={block.body} className="space-y-6" />
            {block.showAccreditations && site.accreditations.length > 0 && (
              <ul className="flex flex-wrap gap-3 pt-2">
                {site.accreditations.map((a, i) => (
                  <li
                    key={a}
                    data-reveal="pop"
                    style={revealDelay(i * 90)}
                    className="flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-base font-bold text-navy-900 shadow-sm"
                  >
                    <Icon name="award" className="size-5 text-accent-600" /> {a}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {block.showActions && (
            <div className="mt-10 flex flex-col gap-4 sm:flex-row">
              <ButtonLink href="/get-a-quote" size="lg">
                Get a quote
              </ButtonLink>
              <ButtonLink href="/contact" variant="secondary" size="lg">
                Speak to our experts
              </ButtonLink>
            </div>
          )}
        </div>
        <div data-reveal={reverse ? "left" : "right"} className={reverse ? "lg:order-1" : ""}>
          <BlockArt media={block.media} />
        </div>
      </Container>
    </section>
  );
}

/** Quiz-style quick start that deep-links into the estimator. */
export function QuickQuizBlock({ block }: { block: B<"quick_quiz"> }) {
  return (
    <section id={block.anchor} className="bg-mist py-20 sm:py-24">
      <Container>
        {block.badges.length > 0 && (
          <div className="mb-10 flex flex-wrap justify-center gap-3">
            {block.badges.map((t, i) => (
              <Badge key={t} data-reveal="pop" style={revealDelay(i * 100)} className="h-9 gap-2 px-5 text-base">
                <Icon name="check" className="size-4 text-brand-200" strokeWidth={3} /> {t}
              </Badge>
            ))}
          </div>
        )}
        <SectionHeading title={<Emphasis text={block.title} />} intro={block.intro || undefined} />
        <ul className="mx-auto mt-12 grid max-w-4xl gap-5 md:grid-cols-3">
          {block.options.map((o, i) => (
            <li key={o.size} data-reveal="pop" style={revealDelay(i * 120)}>
              <Link href={`/get-a-quote?size=${o.size}`} className="group block h-full rounded-2xl focus-visible:ring-4 focus-visible:ring-ring/60 focus-visible:outline-none">
                <Card className="h-full flex-row items-center gap-5 rounded-2xl p-6 shadow-sm ring-0 transition-all duration-300 group-hover:-translate-y-1.5 group-hover:shadow-xl group-hover:ring-2 group-hover:ring-brand-400 md:flex-col md:py-10 md:text-center">
                  <span className="grid size-20 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-600 transition-all duration-300 group-hover:scale-110 group-hover:bg-brand-400 group-hover:text-white">
                    <Icon name={o.icon} className="size-9" strokeWidth={1.5} />
                  </span>
                  <CardHeader className="w-full flex-1 gap-1 px-0 md:flex-none">
                    <CardTitle className="font-display text-2xl font-bold text-navy-900">{o.label}</CardTitle>
                    <CardDescription className="text-base">{o.detail}</CardDescription>
                  </CardHeader>
                </Card>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/** Bright blue band of feature cards that pop up one by one. */
export function FeaturesBlock({ block }: { block: B<"features"> }) {
  return (
    <section id={block.anchor} className="bg-brand-400 py-20 sm:py-24">
      <Container>
        <SectionHeading light title={<Emphasis text={block.title} />} />
        <ul className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4 lg:gap-8">
          {block.items.map((f, i) => (
            <li key={f.title} data-reveal="pop" style={revealDelay((i % 4) * 110)}>
              <Card className="group h-full gap-0 rounded-2xl p-6 text-base ring-0 transition-all duration-300 hover:-translate-y-2 hover:shadow-[0_24px_50px_-20px_rgba(7,11,24,0.5)]">
                <span className="grid size-24 place-items-center rounded-full bg-brand-100 text-brand-500 transition-all duration-500 group-hover:rotate-[360deg] group-hover:bg-brand-400 group-hover:text-white">
                  <Icon name={f.icon} className="size-11" strokeWidth={1.4} />
                </span>
                <CardHeader className="mt-5 gap-3 px-0">
                  <CardTitle>
                    <h3 className="font-display text-xl font-bold">{f.title}</h3>
                  </CardTitle>
                  <CardDescription className="text-[1.0625rem] leading-relaxed text-foreground/85">{f.text}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export function ProcessBlock({ block }: { block: B<"process"> }) {
  return (
    <section id={block.anchor} className="bg-ice py-20 sm:py-28">
      <Container>
        <SectionHeading title={<Emphasis text={block.title} />} intro={block.intro || undefined} />
        <ol className="relative mt-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          <span
            className="absolute top-12 right-[12%] left-[12%] hidden h-1 rounded-full bg-[repeating-linear-gradient(90deg,#4aa1d8_0_14px,transparent_14px_26px)] lg:block"
            aria-hidden="true"
          />
          {block.items.map((s, i) => (
            <li key={s.title} data-reveal="pop" style={revealDelay(i * 150)} className="relative text-center">
              <span className="relative mx-auto grid size-24 place-items-center rounded-full bg-white text-brand-600 shadow-lg ring-8 ring-ice">
                <Icon name={s.icon} className="size-10" strokeWidth={1.6} />
                <span className="absolute -top-1 -right-1 grid size-9 place-items-center rounded-full bg-accent-600 font-display font-bold text-white">{i + 1}</span>
              </span>
              <h3 className="mt-6 font-display text-xl font-bold">{s.title}</h3>
              <p className="mx-auto mt-2 max-w-64 text-lg text-ink/80">{s.text}</p>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

/** The equipment brands fitted (text badges until logo artwork is supplied). */
export function BrandStrip({ block, className = "" }: { block: B<"brands">; className?: string }) {
  return (
    <div className={`rounded-[2rem] bg-[#f7f8fa] px-6 py-10 text-center ${className}`}>
      <p className="font-display text-lg font-bold text-navy-900">{block.title}</p>
      <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
        {block.items.map((b, i) => (
          <li
            key={b}
            data-reveal="pop"
            style={revealDelay(i * 60)}
            className="font-display text-2xl font-extrabold text-navy-900/50 transition-colors hover:text-navy-900"
          >
            {b}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function BrandsBlock({ block }: { block: B<"brands"> }) {
  return (
    <section id={block.anchor} className="bg-white pt-16 sm:pt-20">
      <Container>
        <BrandStrip block={block} />
      </Container>
    </section>
  );
}

/** Team grid; a brands block placed directly after it is shown inside the same section. */
export function TeamBlock({ block, brands }: { block: B<"team">; brands?: B<"brands"> }) {
  return (
    <section id={block.anchor} className="bg-white py-20 sm:py-28">
      <Container>
        <SectionHeading title={<Emphasis text={block.title} />} />
        <ul className="mt-14 grid grid-cols-2 gap-6 lg:grid-cols-4">
          {block.members.map((t, i) => (
            <li key={`${t.name}-${t.role}`} data-reveal="pop" style={revealDelay(i * 110)} className="group text-center">
              <div className="relative mx-auto grid aspect-square w-full place-items-center overflow-hidden rounded-[1.25rem] bg-ice">
                {t.photo?.kind === "image" ? (
                  // eslint-disable-next-line @next/next/no-img-element -- CMS image with known alt; sized by the square frame
                  <img src={t.photo.url} alt={t.photo.alt} className="absolute inset-0 size-full object-cover" loading="lazy" />
                ) : (
                  <>
                    <span className="absolute inset-x-0 top-0 h-1/2 rounded-b-[50%] bg-accent-600/90 transition-transform duration-500 group-hover:-translate-y-4" />
                    <span className="relative grid size-3/5 place-items-center rounded-full bg-white text-brand-400 shadow-lg ring-8 ring-brand-400">
                      <Icon name="engineer" className="size-1/2" strokeWidth={1.25} />
                    </span>
                  </>
                )}
              </div>
              <p className="mt-4 font-display text-lg font-bold text-navy-900">{t.name}</p>
              <p className="text-ink/70">{t.role}</p>
            </li>
          ))}
        </ul>
        {brands && <BrandStrip block={brands} className="mt-20" />}
      </Container>
    </section>
  );
}

/** Closing call-to-action on the illustrated sky background. */
export function CtaBlock({ block, site }: { block: B<"cta">; site: SiteView }) {
  return (
    <section id={block.anchor} className="relative overflow-hidden bg-sky py-20 sm:py-24">
      <Container className="relative text-center">
        <h2 data-reveal="up" className="font-display text-4xl font-extrabold sm:text-5xl [&_em]:text-accent-600 [&_em]:not-italic">
          <Emphasis text={block.title} />
        </h2>
        {block.text && (
          <p data-reveal="up" className="mx-auto mt-5 max-w-2xl text-xl text-ink/85">
            {block.text}
          </p>
        )}
        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          {block.ctas.map((raw, i) => {
            const cta = resolveCta(raw, site);
            return (
              <span key={i} data-reveal="pop" style={i ? revealDelay(i * 120) : undefined}>
                <ButtonLink href={cta.href} variant={ctaVariant(cta.variant)} size="lg">
                  {cta.label}
                </ButtonLink>
              </span>
            );
          })}
        </div>
      </Container>
    </section>
  );
}

export function RichTextBlock({ block }: { block: B<"rich_text"> }) {
  return (
    <section id={block.anchor} className="bg-white py-16 sm:py-24">
      <Container>
        {/* Inner wrapper: Container's own max-width wins over a max-w class passed to it. */}
        <div className="mx-auto max-w-3xl">
          {block.title && (
            <h2 className="mb-8 font-display text-3xl font-extrabold sm:text-4xl [&_em]:text-accent-600 [&_em]:not-italic">
              <Emphasis text={block.title} />
            </h2>
          )}
          <RichText html={block.body} className="cms-prose text-lg leading-relaxed text-ink/85 [&>:first-child]:mt-0" />
        </div>
      </Container>
    </section>
  );
}
