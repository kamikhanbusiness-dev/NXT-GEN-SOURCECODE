import Link from "next/link";
import type { Block } from "@nxtgen/landing-page-contract";
import type { SiteView } from "@/lib/cms/site-view";
import { getServices } from "@/lib/cms/queries";
import { Icon, isIconName } from "@/components/ui/icon";
import { ButtonLink, Container, Stars, revealDelay } from "@/components/ui/primitives";
import { Cloud, Skyline } from "@/components/illustrations/Skyline";
import { HeroThermostat } from "@/components/interactive/HeroThermostat";
import { BlockArt, Emphasis, RichText, ctaVariant, resolveCta } from "./shared";

type HeroBlock = Extract<Block, { type: "hero" }>;
type PageHeroBlock = Extract<Block, { type: "page_hero" }>;

// Clouds drift slowly across the sky at different speeds and heights.
const clouds = [
  { top: "16%", w: "w-40 sm:w-56", dur: "70s", delay: "-10s" },
  { top: "32%", w: "w-28 sm:w-40", dur: "55s", delay: "-35s" },
  { top: "8%", w: "w-32 sm:w-44", dur: "85s", delay: "-60s" },
  { top: "48%", w: "w-36 sm:w-52", dur: "65s", delay: "-20s" },
];

/**
 * Home hero on the animated sky with the city skyline. Holds the page's H1.
 * The 21° thermostat tints the sky through --hero-tint / --hero-mix (see HeroThermostat); at 21° the
 * mix is 0%, so the server-rendered sky is exactly the brand sky.
 */
export function HeroBlock({ block, site }: { block: HeroBlock; site: SiteView }) {
  const ctas = block.ctas.map((raw) => resolveCta(raw, site));
  const [main, second, ...more] = ctas;
  // Trust strip: only facts the business has entered in the hub (trust line, shown rating, accreditations).
  const trust = [
    ...(block.trustLine ? [{ key: "line", icon: "shield" as const, text: block.trustLine }] : []),
    ...(block.showRating && site.rating
      ? [{ key: "rating", icon: "star" as const, text: `${site.rating.value}/5 from ${site.rating.count} ${site.rating.source} reviews` }]
      : []),
    ...site.accreditations.map((a) => ({ key: a, icon: "award" as const, text: a })),
  ];

  return (
    <section
      id={block.anchor}
      data-hero
      className="pt-header relative overflow-hidden bg-[color-mix(in_oklab,var(--color-sky),var(--hero-tint,var(--color-sky))_var(--hero-mix,0%))] transition-[background-color] duration-700 ease-out"
    >
      {clouds.map((c, i) => (
        <Cloud
          key={i}
          className={`pointer-events-none absolute -left-[15%] animate-drift ${c.w}`}
          style={{ top: c.top, animationDuration: c.dur, animationDelay: c.delay }}
        />
      ))}

      <div className="relative mx-auto max-w-6xl px-4 text-center sm:px-6">
        {block.eyebrow && (
          <p className="mx-auto max-w-4xl animate-fade-up font-display text-base font-semibold text-navy-900/80 sm:text-xl">{block.eyebrow}</p>
        )}
        <h1 className="mt-4 animate-fade-up font-display text-[clamp(2rem,10vw,2.6rem)] leading-[1.06] font-extrabold tracking-tight [animation-delay:100ms] sm:mt-5 sm:text-6xl lg:text-[5.25rem] [&_em]:text-accent-600 [&_em]:not-italic">
          <Emphasis text={block.title} />
        </h1>

        {ctas.length > 0 && (
          <div className="mt-9 flex flex-col items-center justify-center gap-3 sm:mt-10 sm:flex-row sm:flex-wrap sm:gap-4">
            {[main, second].filter(Boolean).map((cta, i) => (
              <span key={i} className="animate-pop-in" style={{ animationDelay: `${250 + i * 100}ms` }}>
                <ButtonLink href={cta.href} variant={ctaVariant(cta.variant)} size="lg" icon={i === 0 ? "arrowRight" : undefined}>
                  {cta.label}
                </ButtonLink>
              </span>
            ))}
            {/* Further buttons: full buttons from tablet up, a quiet text link on phones so one action leads. */}
            {more.map((cta, i) => (
              <span key={`more-${i}`} className="animate-pop-in" style={{ animationDelay: `${450 + i * 100}ms` }}>
                <ButtonLink href={cta.href} variant={ctaVariant(cta.variant)} size="lg" className="hidden sm:inline-flex">
                  {cta.label}
                </ButtonLink>
                <Link
                  href={cta.href}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-lg font-semibold text-navy-900 underline decoration-navy-900/30 underline-offset-4 hover:decoration-navy-900 sm:hidden"
                >
                  {cta.label} <Icon name="arrowRight" className="size-4" />
                </Link>
              </span>
            ))}
          </div>
        )}

        <div className="mt-7 flex animate-fade-up flex-col items-center justify-center gap-5 [animation-delay:550ms] sm:mt-8 lg:flex-row lg:gap-6">
        {trust.length > 0 && (
          <ul className="flex flex-wrap items-center justify-center gap-2.5" aria-label="Why customers choose us">
            {trust.map((t) => (
              <li key={t.key} className="flex min-h-10 items-center gap-2 rounded-full bg-white/70 px-4 py-1.5 text-base font-medium text-navy-900 ring-1 ring-navy-900/8">
                {t.icon === "star" ? <Stars className="size-4" /> : <Icon name={t.icon} className="size-5 text-accent-600" />}
                {t.text}
              </li>
            ))}
          </ul>
        )}

          <HeroThermostat />
        </div>
      </div>

      <Skyline className="relative mt-6 block h-[200px] w-full animate-fade-up [animation-delay:300ms] sm:h-[280px] lg:mt-8 lg:h-[340px]" />
    </section>
  );
}

/** Inner-page hero: H1, intro copy, optional buttons/service chips, illustration or image. */
export async function PageHeroBlock({ block }: { block: PageHeroBlock }) {
  const services = block.showServiceChips ? await getServices() : [];
  return (
    <section id={block.anchor} className={`pt-header overflow-hidden pb-16 sm:pb-24 ${block.tone === "ice" ? "bg-ice" : "bg-ice"}`}>
      <Container className="grid items-center gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div className="animate-slide-left">
          <h1 className="font-display text-[2.5rem] leading-[1.1] font-extrabold tracking-tight sm:text-6xl [&_em]:text-accent-600 [&_em]:not-italic">
            <Emphasis text={block.title} />
          </h1>
          <div className="mt-7 space-y-5 text-lg leading-relaxed text-ink/85 sm:text-xl">
            <RichText html={block.body} className="space-y-5" />
            {services.length > 0 && (
              <ul className="flex flex-wrap gap-2 pt-2">
                {services.map((s, i) => (
                  <li key={s.slug} data-reveal="pop" style={revealDelay(300 + i * 70)}>
                    <a
                      href={`#${s.slug}`}
                      className="flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-base font-medium text-navy-900 shadow-sm ring-1 ring-black/5 transition-all hover:-translate-y-0.5 hover:bg-brand-400 hover:text-white"
                    >
                      {isIconName(s.icon) && <Icon name={s.icon} className="size-4" />} {s.name.replace("Air Conditioning ", "").replace(" Air Conditioning", "")}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {block.showActions && (
            <div className="mt-9 flex flex-col gap-4 sm:flex-row">
              <ButtonLink href="/get-a-quote" size="lg">
                Get a quote
              </ButtonLink>
              <ButtonLink href="/contact" variant="secondary" size="lg">
                Speak to our experts
              </ButtonLink>
            </div>
          )}
        </div>
        {block.media && (
          <div className="animate-slide-right">
            <BlockArt media={block.media} priority />
          </div>
        )}
      </Container>
    </section>
  );
}
