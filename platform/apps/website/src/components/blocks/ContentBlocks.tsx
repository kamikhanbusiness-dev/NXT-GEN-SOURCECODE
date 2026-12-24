import Link from "next/link";
import type { Block } from "@nxtgen/landing-page-contract";
import type { SiteView } from "@/lib/cms/site-view";
import { Icon } from "@/components/ui/icon";
import { ButtonLink, Container, SectionHeading, revealDelay } from "@/components/ui/primitives";
import { BlockArt, Emphasis, RichText, ctaVariant, resolveCta } from "./shared";

type B<T extends Block["type"]> = Extract<Block, { type: T }>;

const bgs = { white: "bg-white", ice: "bg-ice", grey: "bg-ice", brand: "bg-brand-400", navy: "bg-navy-900 text-white" } as const;

/** Text + illustration two-column block; the image slides in from its side. */
export function SplitBlock({ block, site }: { block: B<"split">; site: SiteView }) {
  const { reverse } = block;
  return (
    <section id={block.anchor} className={`overflow-hidden py-section ${bgs[block.background]}`}>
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

/** Room-size price starter: three large choices that deep-link into the estimator with the size filled in. */
export function QuickQuizBlock({ block }: { block: B<"quick_quiz"> }) {
  return (
    <section id={block.anchor} className="bg-ice-200 py-section">
      <Container>
        {block.badges.length > 0 && (
          <ul className="mb-8 flex flex-wrap justify-center gap-2.5" aria-label="What you get">
            {block.badges.map((t, i) => (
              <li
                key={t}
                data-reveal="pop"
                style={revealDelay(i * 100)}
                className="flex min-h-9 items-center gap-2 rounded-full bg-white px-4 text-base font-semibold text-navy-900 shadow-soft"
              >
                <Icon name="check" className="size-4 text-accent-600" strokeWidth={3} /> {t}
              </li>
            ))}
          </ul>
        )}
        <SectionHeading title={<Emphasis text={block.title} />} intro={block.intro || undefined} />
        <ul className="mx-auto mt-12 grid max-w-5xl gap-4 sm:gap-5 md:grid-cols-3">
          {block.options.map((o, i) => (
            <li key={o.size} data-reveal="pop" style={revealDelay(i * 120)}>
              <Link
                href={`/get-a-quote?size=${o.size}`}
                className="group flex h-full items-center gap-5 rounded-card bg-white p-5 shadow-soft ring-1 ring-navy-900/6 transition-[translate,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lift hover:ring-2 hover:ring-brand-400 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-400 sm:p-6 md:flex-col md:items-stretch md:gap-6 md:p-8"
              >
                <span className="grid size-16 shrink-0 place-items-center rounded-2xl bg-ice text-brand-700 transition-colors duration-200 group-hover:bg-brand-600 group-hover:text-white md:size-20">
                  <Icon name={o.icon} className="size-8 md:size-9" strokeWidth={1.6} />
                </span>
                <span className="flex flex-1 flex-col gap-1">
                  <span className="font-display text-2xl leading-tight font-extrabold text-navy-900 md:text-[1.75rem]">{o.label}</span>
                  <span className="text-base text-ink/75">{o.detail}</span>
                  <span className="mt-2 inline-flex items-center gap-1.5 text-base font-bold text-accent-700 md:mt-4">
                    Start from this size
                    <Icon name="arrowRight" className="size-4 transition-transform group-hover:translate-x-1" />
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

/** Reasons to choose NXTGEN: a calm two-column list (icon, title, line of text) rather than a grid of cards. */
export function FeaturesBlock({ block }: { block: B<"features"> }) {
  return (
    <section id={block.anchor} className="bg-ice py-section">
      <Container>
        <SectionHeading title={<Emphasis text={block.title} />} />
        <ul className="mx-auto mt-12 grid max-w-5xl gap-x-12 gap-y-8 sm:mt-14 md:grid-cols-2">
          {block.items.map((f, i) => (
            <li key={f.title} data-reveal="up" style={revealDelay((i % 2) * 90)} className="flex gap-5">
              <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white text-brand-700 shadow-soft ring-1 ring-navy-900/6">
                <Icon name={f.icon} className="size-7" strokeWidth={1.6} />
              </span>
              <div>
                <h3 className="font-display text-xl font-bold text-navy-900">{f.title}</h3>
                <p className="mt-1.5 text-[1.0625rem] leading-relaxed text-ink/80">{f.text}</p>
              </div>
            </li>
          ))}
        </ul>
      </Container>
    </section>
  );
}

export function ProcessBlock({ block }: { block: B<"process"> }) {
  return (
    <section id={block.anchor} className="bg-ice py-section">
      <Container>
        <SectionHeading title={<Emphasis text={block.title} />} intro={block.intro || undefined} />
        <ol className="relative mt-16 grid gap-10 sm:grid-cols-2 lg:grid-cols-4 lg:gap-6">
          <span
            className="absolute top-12 right-[12%] left-[12%] hidden h-1 rounded-full bg-[repeating-linear-gradient(90deg,#4aa1d8_0_14px,transparent_14px_26px)] lg:block"
            aria-hidden="true"
          />
          {block.items.map((s, i) => (
            <li key={s.title} data-reveal="pop" style={revealDelay(i * 150)} className="relative text-center">
              <span className="relative mx-auto grid size-24 place-items-center rounded-full bg-white text-brand-700 shadow-soft ring-8 ring-ice">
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
    <div className={`rounded-card bg-ice px-6 py-9 text-center ring-1 ring-navy-900/5 ${className}`}>
      <p className="text-base font-semibold tracking-wide text-ink/70">{block.title}</p>
      <ul className="mt-6 flex flex-wrap items-center justify-center gap-x-10 gap-y-4">
        {block.items.map((b, i) => (
          <li
            key={b}
            data-reveal="pop"
            style={revealDelay(i * 60)}
            className="font-display text-2xl font-extrabold text-navy-900/60 transition-colors hover:text-navy-900"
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
    <section id={block.anchor} className="relative overflow-hidden bg-sky py-section">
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
