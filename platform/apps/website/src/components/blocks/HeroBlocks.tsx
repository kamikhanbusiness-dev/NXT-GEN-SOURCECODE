import type { Block } from "@nxtgen/landing-page-contract";
import type { SiteView } from "@/lib/cms/site-view";
import { getServices } from "@/lib/cms/queries";
import { Icon, isIconName } from "@/components/ui/icon";
import { ButtonLink, Container, Stars, revealDelay } from "@/components/ui/primitives";
import { Cloud, Skyline } from "@/components/illustrations/Skyline";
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

/** Home hero on the animated sky with the city skyline. Holds the page's H1. */
export function HeroBlock({ block, site }: { block: HeroBlock; site: SiteView }) {
  return (
    <section id={block.anchor} className="pt-header relative overflow-hidden bg-sky">
      {clouds.map((c, i) => (
        <Cloud
          key={i}
          className={`pointer-events-none absolute -left-[15%] animate-drift ${c.w}`}
          style={{ top: c.top, animationDuration: c.dur, animationDelay: c.delay }}
        />
      ))}

      <div className="relative mx-auto max-w-6xl px-4 text-center sm:px-6">
        {block.eyebrow && (
          <p className="animate-fade-up font-display text-base font-semibold text-navy-900 sm:text-2xl">{block.eyebrow}</p>
        )}
        <h1 className="mt-5 animate-fade-up font-display text-[clamp(2rem,11vw,2.6rem)] leading-[1.08] font-extrabold tracking-tight [animation-delay:100ms] sm:text-6xl lg:text-[5.25rem] [&_em]:text-accent-600 [&_em]:not-italic">
          <Emphasis text={block.title} />
        </h1>

        {block.ctas.length > 0 && (
          <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row sm:flex-wrap">
            {block.ctas.map((raw, i) => {
              const cta = resolveCta(raw, site);
              return (
                <span key={i} className="animate-pop-in" style={{ animationDelay: `${250 + i * 100}ms` }}>
                  <ButtonLink href={cta.href} variant={ctaVariant(cta.variant)} size="lg">
                    {cta.label}
                  </ButtonLink>
                </span>
              );
            })}
          </div>
        )}

        {(block.showRating && site.rating) || block.trustLine ? (
          <p className="mt-8 flex animate-fade-up flex-wrap items-center justify-center gap-x-6 gap-y-2 text-base font-medium text-navy-900 [animation-delay:550ms]">
            {block.showRating && site.rating && (
              <span className="flex items-center gap-2">
                <Stars className="size-5" /> {site.rating.value}/5 from {site.rating.count} {site.rating.source} reviews
              </span>
            )}
            {block.trustLine && (
              <span className="flex items-center gap-2">
                <Icon name="shield" className="size-5 text-accent-600" /> {block.trustLine}
              </span>
            )}
          </p>
        ) : null}
      </div>

      <Skyline className="relative mt-10 block h-[200px] w-full animate-fade-up [animation-delay:300ms] sm:h-[280px] lg:mt-14 lg:h-[360px]" />
    </section>
  );
}

/** Inner-page hero: H1, intro copy, optional buttons/service chips, illustration or image. */
export async function PageHeroBlock({ block }: { block: PageHeroBlock }) {
  const services = block.showServiceChips ? await getServices() : [];
  return (
    <section id={block.anchor} className={`pt-header overflow-hidden pb-16 sm:pb-24 ${block.tone === "ice" ? "bg-ice" : "bg-[#f7f8fa]"}`}>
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
