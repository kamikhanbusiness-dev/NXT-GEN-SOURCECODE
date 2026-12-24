import Link from "next/link";
import { Fragment } from "react";
import { splitEmphasis, type Block } from "@nxtgen/landing-page-contract";
import type { SiteView } from "@/lib/cms/site-view";
import { getServices } from "@/lib/cms/queries";
import { Icon, isIconName } from "@/components/ui/icon";
import { ButtonLink, Container, Stars, revealDelay } from "@/components/ui/primitives";
import { Cloud, Skyline } from "@/components/illustrations/Skyline";
import { GridPattern } from "@/components/magicui/grid-pattern";
import { AnimatedShinyText } from "@/components/magicui/animated-shiny-text";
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
 * The hub title, revealed word by word (CSS only, so it never waits on JavaScript). *Emphasis* words keep their
 * <em>; spaces stay real text so the heading reads and indexes exactly as written.
 */
function WordReveal({ text, startMs = 80, stepMs = 55 }: { text: string; startMs?: number; stepMs?: number }) {
  let n = 0;
  return (
    <>
      {splitEmphasis(text).map((part, pi) => {
        const words = part.text.split(/(\s+)/).map((w, wi) =>
          !w || /^\s+$/.test(w) ? (
            w
          ) : (
            <span key={wi} className="inline-block animate-word-in" style={{ animationDelay: `${startMs + n++ * stepMs}ms` }}>
              {w}
            </span>
          ),
        );
        return part.em ? <em key={pi}>{words}</em> : <Fragment key={pi}>{words}</Fragment>;
      })}
    </>
  );
}

/**
 * Home hero: the client's sky, drifting clouds and the Nottingham skyline (Council House dome), with a centred
 * headline. The site mood (globals.css) slowly turns this sky from a cool morning to a warm sunset and back: a pale
 * haze when cool, a golden sun and sunset wash when warm, and the skyline's windows follow. Holds the H1.
 */
export function HeroBlock({ block, site }: { block: HeroBlock; site: SiteView }) {
  const ctas = block.ctas.map((raw) => resolveCta(raw, site));
  const [main, second, ...more] = ctas;
  // Verified facts only: rating when shown in the hub, and accreditations entered under Settings → Trust.
  const proof = [
    ...(block.showRating && site.rating
      ? [{ key: "rating", icon: "star" as const, text: `${site.rating.value}/5 from ${site.rating.count} ${site.rating.source} reviews` }]
      : []),
    ...site.accreditations.map((a) => ({ key: a, icon: "award" as const, text: a })),
  ];

  return (
    <section id={block.anchor} data-hero className="pt-header relative isolate overflow-hidden bg-(--vibe-sky)">
      {/* Aurora: two slow-moving pools of light in the thermostat's mood colour (still for reduced motion). */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[75%] overflow-hidden">
        <div className="absolute top-[4%] left-[12%] h-[24rem] w-[38rem] max-w-[90vw] animate-aurora rounded-full bg-(--vibe-glow) opacity-[0.22] blur-3xl" />
        <div className="absolute top-[18%] right-[8%] h-[20rem] w-[30rem] max-w-[80vw] animate-aurora rounded-full bg-white opacity-60 blur-3xl [animation-delay:-9s] [animation-direction:alternate-reverse]" />
      </div>
      {/* Environment: soft morning haze when the mood is cool; a low golden sun and sunset wash over the skyline when warm. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-x-0 top-0 h-2/3 bg-gradient-to-b from-white/70 to-transparent opacity-(--vibe-cool)" />
        <div className="absolute inset-x-0 bottom-0 h-3/5 bg-gradient-to-t from-[#ff9a5a]/45 via-[#ffc58a]/25 to-transparent opacity-(--vibe-warm)" />
        <div className="absolute top-[18%] right-[9%] size-24 sm:right-[12%] lg:size-28">
          <div className="absolute -inset-24 rounded-full bg-[radial-gradient(circle,rgb(255_255_255/0.8),transparent_60%)] opacity-(--vibe-cool)" />
          <div className="absolute -inset-28 rounded-full bg-[radial-gradient(circle,rgb(255_170_90/0.5),transparent_60%)] opacity-(--vibe-warm)" />
          <div className="absolute inset-0 hidden rounded-full bg-[radial-gradient(circle_at_42%_40%,#fff7dc,#ffd27e_42%,#ffab5c_66%,rgb(255_171_92/0)_71%)] opacity-(--vibe-warm) blur-[1.5px] sm:block" />
        </div>
      </div>
      <GridPattern
        width={56}
        height={56}
        className="-z-10 stroke-navy-900/[0.05] [mask-image:radial-gradient(ellipse_70%_55%_at_50%_35%,#000_25%,transparent_100%)]"
      />
      {clouds.map((c, i) => (
        <Cloud
          key={i}
          className={`pointer-events-none absolute -left-[15%] -z-10 animate-drift ${c.w}`}
          style={{ top: c.top, animationDuration: c.dur, animationDelay: c.delay }}
        />
      ))}

      <div className="relative mx-auto max-w-6xl px-4 text-center sm:px-6">
        {block.trustLine && (
          <p className="inline-flex animate-fade-up items-center gap-2 rounded-full bg-white/70 py-1.5 pr-3.5 pl-1.5 text-left text-[0.8125rem] font-medium sm:pr-4 shadow-soft ring-1 ring-navy-900/8 backdrop-blur sm:text-base">
            <span className="grid size-7 shrink-0 place-items-center rounded-full bg-accent-600 text-white">
              <Icon name="shield" className="size-4" strokeWidth={2.25} />
            </span>
            <AnimatedShinyText shimmerWidth={140} className="mx-0 max-w-none text-navy-900/85 via-navy-900">
              {block.trustLine}
            </AnimatedShinyText>
          </p>
        )}

        {block.eyebrow && (
          <p className="mx-auto mt-6 max-w-[19rem] font-display text-[0.9375rem] leading-snug font-semibold text-balance text-navy-900/65 sm:mt-5 sm:max-w-4xl sm:text-xl sm:text-navy-900/80">{block.eyebrow}</p>
        )}

        <h1 className="mx-auto mt-4 max-w-5xl font-display text-[clamp(2.4rem,11.2vw,3.1rem)] leading-[0.98] font-extrabold tracking-[-0.045em] text-balance text-navy-900 sm:mt-3 sm:leading-[1.02] sm:tracking-[-0.035em] sm:text-6xl lg:text-[4.35rem] [&_em]:text-accent-600 [&_em]:not-italic">
          <WordReveal text={block.title} />
        </h1>

        {ctas.length > 0 && (
          <div className="mx-auto mt-8 flex max-w-[22rem] flex-col items-stretch justify-center gap-3 sm:max-w-none sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
            {[main, second].filter(Boolean).map((cta, i) => (
              <span key={i} className="flex animate-pop-in flex-col sm:block" style={{ animationDelay: `${350 + i * 90}ms` }}>
                <ButtonLink href={cta.href} variant={ctaVariant(cta.variant)} size="lg" icon={i === 0 ? "arrowRight" : undefined} className="w-full sm:w-auto">
                  {cta.label}
                </ButtonLink>
              </span>
            ))}
            {/* Further buttons: full buttons from tablet up, a quiet text link on phones so one action leads. */}
            {more.map((cta, i) => (
              <span key={`more-${i}`} className="animate-pop-in text-center" style={{ animationDelay: `${530 + i * 90}ms` }}>
                <ButtonLink href={cta.href} variant={ctaVariant(cta.variant)} size="lg" className="hidden sm:inline-flex">
                  {cta.label}
                </ButtonLink>
                <Link
                  href={cta.href}
                  className="group inline-flex min-h-11 items-center gap-1.5 rounded-full px-3 text-lg font-semibold text-navy-900 underline decoration-navy-900/25 underline-offset-[6px] hover:decoration-navy-900 sm:hidden"
                >
                  {cta.label} <Icon name="arrowRight" className="size-4 transition-transform group-hover:translate-x-0.5" />
                </Link>
              </span>
            ))}
          </div>
        )}

        {proof.length > 0 && (
          <ul className="mt-7 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-base font-medium text-navy-900" aria-label="Accreditations and reviews">
            {proof.map((t) => (
              <li key={t.key} className="flex items-center gap-2">
                {t.icon === "star" ? <Stars className="size-4" /> : <Icon name={t.icon} className="size-5 text-accent-600" />}
                {t.text}
              </li>
            ))}
          </ul>
        )}
      </div>

      <Skyline className="relative mt-6 block h-[190px] w-full animate-fade-up [animation-delay:300ms] sm:h-[250px] lg:mt-2 lg:h-[290px]" />
    </section>
  );
}

/** Inner-page hero: H1, intro copy, optional buttons/service chips, illustration or image. */
export async function PageHeroBlock({ block }: { block: PageHeroBlock }) {
  const services = block.showServiceChips ? await getServices() : [];
  return (
    <section id={block.anchor} className={`pt-header relative isolate overflow-hidden pb-16 sm:pb-24 ${block.tone === "ice" ? "bg-ice" : "bg-ice"}`}>
        <GridPattern width={56} height={56} className="-z-10 stroke-navy-900/[0.05] [mask-image:radial-gradient(ellipse_60%_70%_at_30%_30%,#000_20%,transparent_100%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-[10%] -z-10 h-80 w-[min(48rem,110vw)] rounded-full bg-(--vibe-glow) opacity-[0.16] blur-3xl" />
      <Container className="grid items-center gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16">
        <div className="animate-slide-left">
          <h1 className="font-display text-[2.5rem] leading-[1.05] font-extrabold tracking-[-0.035em] text-balance text-navy-900 sm:text-6xl [&_em]:text-accent-600 [&_em]:not-italic">
            <Emphasis text={block.title} />
          </h1>
          <div className="mt-6 space-y-5 text-lg leading-relaxed text-ink/75 sm:text-xl">
            <RichText html={block.body} className="space-y-5" />
            {services.length > 0 && (
              <ul className="flex flex-wrap gap-2 pt-2">
                {services.map((s, i) => (
                  <li key={s.slug} data-reveal="pop" style={revealDelay(300 + i * 70)}>
                    <a
                      href={`#${s.slug}`}
                      className="flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[0.9375rem] font-medium text-navy-900 shadow-xs ring-1 ring-navy-900/10 transition-colors ring-inset hover:bg-slate-50 hover:ring-navy-900/20"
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
