import Link from "next/link";
import type { Block } from "@nxtgen/landing-page-contract";
import type { SiteView } from "@/lib/cms/site-view";
import { Icon } from "@/components/ui/icon";
import { ButtonLink, Container, SectionHeading, revealDelay } from "@/components/ui/primitives";
import { BlurFade } from "@/components/magicui/blur-fade";
import { BorderBeam } from "@/components/magicui/border-beam";
import { GridPattern } from "@/components/magicui/grid-pattern";
import { Skyline } from "@/components/illustrations/Skyline";
import { BlockArt, Emphasis, RichText, ctaVariant, resolveCta } from "./shared";

type B<T extends Block["type"]> = Extract<Block, { type: T }>;

const bgs = { white: "bg-white", ice: "bg-ice", grey: "bg-ice", brand: "bg-brand-400", navy: "bg-navy-900 text-white" } as const;

/** Text + picture, two columns. Copy fades in first, then the framed picture. */
export function SplitBlock({ block, site }: { block: B<"split">; site: SiteView }) {
  const { reverse } = block;
  const dark = block.background === "navy";
  return (
    <section id={block.anchor} className={`overflow-hidden py-section ${bgs[block.background]}`}>
      <Container className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
        <BlurFade inView direction="up" offset={10} className={reverse ? "lg:order-2" : ""}>
          <h2
            className={`font-display text-[2.15rem] leading-[1.08] font-extrabold tracking-[-0.03em] text-balance sm:text-5xl [&_em]:not-italic ${dark ? "text-white [&_em]:text-brand-300" : "[&_em]:text-accent-600"}`}
          >
            <Emphasis text={block.title} />
          </h2>
          <div className={`mt-6 space-y-5 text-lg leading-relaxed ${dark ? "text-white/80" : "text-ink/75"}`}>
            <RichText html={block.body} className="space-y-5" />
            {block.showAccreditations && site.accreditations.length > 0 && (
              <ul className="flex flex-wrap gap-2.5 pt-2">
                {site.accreditations.map((a) => (
                  <li key={a} className="flex items-center gap-2 rounded-full bg-white px-4 py-2 text-base font-semibold text-navy-900 shadow-soft ring-1 ring-navy-900/6">
                    <Icon name="award" className="size-5 text-accent-600" /> {a}
                  </li>
                ))}
              </ul>
            )}
          </div>
          {block.showActions && (
            <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:gap-4">
              <ButtonLink href="/get-a-quote" size="lg" icon="arrowRight">
                Get a quote
              </ButtonLink>
              <ButtonLink href="/contact" variant="secondary" size="lg">
                Speak to our experts
              </ButtonLink>
            </div>
          )}
        </BlurFade>
        <BlurFade inView direction="up" offset={16} delay={0.12} className={reverse ? "lg:order-1" : ""}>
          <div className="relative">
            <div aria-hidden="true" className="absolute -inset-6 -z-10 rounded-[3rem] bg-gradient-to-br from-(--vibe-glow)/30 via-transparent to-accent-500/15 blur-2xl" />
            <div className="animate-float [animation-duration:9s]">
              <BlockArt media={block.media} />
            </div>
          </div>
        </BlurFade>
      </Container>
    </section>
  );
}

/**
 * Room-size price starter: one panel with three large choices, each deep-linking into the estimator with the
 * size filled in. A slow border beam marks it as the place to start.
 */
export function QuickQuizBlock({ block }: { block: B<"quick_quiz"> }) {
  return (
    <section id={block.anchor} className="relative isolate overflow-hidden bg-ice-200 py-section">
      <GridPattern width={48} height={48} className="-z-10 stroke-navy-900/[0.06] [mask-image:radial-gradient(ellipse_60%_70%_at_50%_50%,#000_20%,transparent_100%)]" />
      <Container>
        <SectionHeading title={<Emphasis text={block.title} />} intro={block.intro || undefined} />
        <BlurFade inView direction="up" offset={16} delay={0.1} className="relative mx-auto mt-12 max-w-5xl rounded-[2rem] bg-white p-2 shadow-lift ring-1 ring-navy-900/8">
          <BorderBeam size={140} duration={10} colorFrom="var(--color-accent-500)" colorTo="var(--color-brand-400)" borderWidth={2} />
          <ul className="grid divide-y divide-navy-900/8 md:grid-cols-3 md:divide-x md:divide-y-0">
            {block.options.map((o) => (
              <li key={o.size}>
                <Link
                  href={`/get-a-quote?size=${o.size}`}
                  data-spotlight
                  className="group flex h-full items-center gap-5 rounded-[1.5rem] p-5 transition-colors hover:bg-ice focus-visible:outline-3 focus-visible:outline-offset-[-3px] focus-visible:outline-brand-400 sm:p-6 md:flex-col md:items-start md:gap-8 md:p-8"
                >
                  <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-ice text-brand-700 ring-1 ring-navy-900/6 transition-colors duration-200 group-hover:bg-accent-600 group-hover:text-white group-hover:ring-accent-600 md:size-16">
                    <Icon name={o.icon} className="size-7 md:size-8" strokeWidth={1.6} />
                  </span>
                  <span className="flex flex-1 flex-col gap-1">
                    <span className="font-display text-2xl leading-tight font-extrabold tracking-tight text-navy-900 md:text-[2rem]">{o.label}</span>
                    <span className="text-base text-ink/70">{o.detail}</span>
                    <span className="mt-2 inline-flex items-center gap-1.5 text-base font-bold text-accent-700 md:mt-5">
                      Start from this size
                      <Icon name="arrowRight" className="size-4 transition-transform group-hover:translate-x-1" />
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </BlurFade>
        {block.badges.length > 0 && (
          <ul className="mt-8 flex flex-wrap justify-center gap-x-7 gap-y-2" aria-label="What you get">
            {block.badges.map((t) => (
              <li key={t} className="flex items-center gap-2 text-base font-medium text-navy-900">
                <span className="grid size-5 place-items-center rounded-full bg-navy-900 text-white">
                  <Icon name="check" className="size-3" strokeWidth={3.5} />
                </span>
                {t}
              </li>
            ))}
          </ul>
        )}
      </Container>
    </section>
  );
}

/** Reasons to choose NXTGEN: a bordered grid (Tailark style) with hairline dividers instead of floating cards. */
export function FeaturesBlock({ block }: { block: B<"features"> }) {
  const cols = block.items.length % 3 === 0 ? "lg:grid-cols-3" : "lg:grid-cols-4";
  return (
    <section id={block.anchor} className="bg-ice py-section">
      <Container>
        <SectionHeading title={<Emphasis text={block.title} />} />
        <BlurFade inView direction="up" offset={16} delay={0.1} className="mt-14">
          <ul className={`grid overflow-hidden rounded-[2rem] bg-navy-900/8 ring-1 ring-navy-900/8 sm:grid-cols-2 ${cols} gap-px`}>
            {block.items.map((f, i) => (
              <li key={f.title} data-spotlight className="group overflow-hidden bg-white p-7 sm:p-8">
                <span aria-hidden="true" className="absolute top-5 right-6 font-display text-5xl font-extrabold tracking-tight text-navy-900/[0.05] transition-colors duration-500 group-hover:text-accent-600/10">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="grid size-12 place-items-center rounded-2xl bg-gradient-to-br from-navy-800 to-navy-950 text-white shadow-[0_8px_20px_-8px_rgb(28_32_51/0.6)] ring-1 ring-white/10 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:rotate-[-4deg]">
                  <Icon name={f.icon} className="size-6" strokeWidth={1.7} />
                </span>
                <h3 className="mt-6 font-display text-lg font-bold text-navy-900">{f.title}</h3>
                <p className="mt-2 text-base leading-relaxed text-ink/70">{f.text}</p>
              </li>
            ))}
          </ul>
        </BlurFade>
      </Container>
    </section>
  );
}

/** How it works: a dark, grained band with numbered steps on glass cards (the page's one navy section). */
export function ProcessBlock({ block }: { block: B<"process"> }) {
  return (
    <section id={block.anchor} className="grain relative isolate overflow-hidden bg-navy-900 py-section text-white">
      <GridPattern width={56} height={56} className="-z-10 stroke-white/[0.06] [mask-image:radial-gradient(ellipse_80%_70%_at_50%_0%,#000_20%,transparent_100%)]" />
      {/* Soft glow that follows the thermostat mood (icy blue / sunset orange). */}
      <div aria-hidden="true" className="pointer-events-none absolute -top-48 left-1/2 -z-10 h-96 w-[min(56rem,120vw)] -translate-x-1/2 rounded-full bg-(--vibe-glow) opacity-25 blur-3xl" />
      <Container>
        <SectionHeading light title={<Emphasis text={block.title} />} intro={block.intro || undefined} />
        <ol className="relative mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          {block.items.map((s, i) => (
            <li key={s.title} className="relative">
              <BlurFade
                inView
                direction="up"
                offset={12}
                delay={i * 0.1}
                data-spotlight="dark"
                className="flex h-full flex-col items-center rounded-[1.75rem] bg-white/[0.04] p-7 text-center ring-1 ring-white/10 backdrop-blur-sm transition-colors hover:bg-white/[0.07] lg:items-start lg:text-left"
              >
                <span className="relative grid size-14 place-items-center rounded-2xl bg-white/10 text-brand-300 ring-1 ring-white/15 backdrop-blur">
                  <Icon name={s.icon} className="size-7" strokeWidth={1.6} />
                  <span className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full bg-accent-600 text-sm font-bold text-white ring-4 ring-navy-900">{i + 1}</span>
                </span>
                <h3 className="mt-6 font-display text-xl font-bold text-white">{s.title}</h3>
                <p className="mt-2 max-w-72 text-base leading-relaxed text-white/70">{s.text}</p>
              </BlurFade>
            </li>
          ))}
        </ol>
      </Container>
    </section>
  );
}

/** The equipment brands fitted, each named once in a calm row (text wordmarks until logo artwork is supplied). */
export function BrandStrip({ block, className = "" }: { block: B<"brands">; className?: string }) {
  return (
    <div className={`text-center ${className}`}>
      <p className="text-sm font-semibold tracking-[0.12em] text-ink/75 uppercase">{block.title}</p>
      <ul className="mx-auto mt-6 flex max-w-4xl flex-wrap items-center justify-center gap-x-10 gap-y-4 sm:gap-x-16">
        {block.items.map((b, i) => (
          <li
            key={b}
            data-reveal="pop"
            style={revealDelay(i * 80)}
            className="font-display text-2xl font-extrabold tracking-tight whitespace-nowrap text-navy-900/55 transition-colors hover:text-navy-900 sm:text-3xl"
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
    <section id={block.anchor} className="border-y border-navy-900/6 bg-white py-14 sm:py-16">
      <Container>
        <BrandStrip block={block} />
      </Container>
    </section>
  );
}

/** Team grid; a brands block placed directly after it is shown inside the same section. */
export function TeamBlock({ block, brands }: { block: B<"team">; brands?: B<"brands"> }) {
  return (
    <section id={block.anchor} className="bg-white py-section">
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
    <section id={block.anchor} className="bg-white py-section">
      <Container>
        <div className="relative isolate overflow-hidden rounded-[2rem] bg-(--vibe-sky) px-6 pt-14 text-center ring-1 ring-navy-900/[0.06] sm:px-12 sm:pt-20">
          <GridPattern width={48} height={48} className="-z-10 stroke-navy-900/[0.05] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_30%,#000_20%,transparent_100%)]" />
          <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-1/2 -z-10 h-72 w-[min(48rem,110vw)] -translate-x-1/2 animate-aurora rounded-full bg-(--vibe-glow) opacity-20 blur-3xl" />
        <h2 data-reveal="up" className="mx-auto max-w-3xl font-display text-[2.15rem] leading-[1.08] font-extrabold tracking-[-0.03em] text-balance text-navy-900 sm:text-5xl [&_em]:text-accent-600 [&_em]:not-italic">
          <Emphasis text={block.title} />
        </h2>
        {block.text && (
          <p data-reveal="up" className="mx-auto mt-5 max-w-2xl text-lg text-ink/75 sm:text-xl">
            {block.text}
          </p>
        )}
        <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:flex-row">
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
          <Skyline className="pointer-events-none relative -mx-6 mt-12 block h-[110px] w-[calc(100%+3rem)] opacity-90 sm:-mx-12 sm:h-[150px] sm:w-[calc(100%+6rem)]" />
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
