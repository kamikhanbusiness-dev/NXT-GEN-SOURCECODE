import { Suspense } from "react";
import { getQuotePricing, getSite } from "@/lib/cms/queries";
import { Icon, isIconName } from "@/components/ui/icon";
import { Container, Stars } from "@/components/ui/primitives";
import { GridPattern } from "@/components/magicui/grid-pattern";
import { QuoteWizard } from "@/components/quote/QuoteWizard";
import { PricingProvider } from "@/components/quote/PricingProvider";
import { Ticker } from "@/components/interactive/Ticker";
import { CmsPage, pageMetadata } from "@/components/blocks/CmsPage";
import { Emphasis } from "@/components/blocks/shared";

/** Title/description from the CMS (Website → Pages → Get a Quote); any blocks added there show below the wizard. */
export const generateMetadata = () => pageMetadata("get-a-quote");

// Reads ?size= from the home page quick-start links. searchParams is request
// data, so it's read inside <Suspense> to keep the rest of the page static.
async function WizardWithPreset({ searchParams }: { searchParams: PageProps<"/get-a-quote">["searchParams"] }) {
  const { size } = await searchParams;
  return <QuoteWizard initialSize={typeof size === "string" ? size : undefined} />;
}

export default async function QuotePage({ searchParams }: PageProps<"/get-a-quote">) {
  const [site, pricing] = await Promise.all([getSite(), getQuotePricing()]);
  const copy = site.content.quotePage;
  const wizard = (
    <div className="bg-mist">
      <section className="pt-header relative isolate overflow-hidden bg-(--vibe-sky) pb-8 text-center sm:pb-10">
        <GridPattern width={56} height={56} className="-z-10 stroke-navy-900/[0.05] [mask-image:radial-gradient(ellipse_70%_80%_at_50%_30%,#000_25%,transparent_100%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute top-0 left-1/2 -z-10 h-80 w-[min(56rem,120vw)] -translate-x-1/2 rounded-full bg-(--vibe-glow) opacity-20 blur-3xl" />
        <Container>
          <h1 className="animate-text-up font-display text-[2rem] leading-[1.05] font-extrabold tracking-[-0.035em] text-balance text-navy-900 sm:text-5xl [&_em]:not-italic [&_em]:text-accent-600">
            <Emphasis text={copy.title} />
          </h1>
          {copy.intro && <p className="mx-auto mt-3 max-w-2xl animate-text-up text-base text-ink/75 sm:text-lg [animation-delay:100ms]">{copy.intro}</p>}
          <ul className="mt-5 flex animate-fade-up flex-wrap justify-center gap-2.5 text-sm font-medium text-navy-900 [animation-delay:200ms]">
            {site.rating && (
              <li className="flex items-center gap-2 rounded-full bg-white/80 px-3.5 py-1.5 shadow-xs ring-1 ring-navy-900/[0.07] backdrop-blur">
                <Stars className="size-4" /> {site.rating.value}/5 from {site.rating.count} reviews
              </li>
            )}
            {copy.highlights.map((h) => (
              <li key={h.text} className="flex items-center gap-2 rounded-full bg-white/80 px-3.5 py-1.5 shadow-xs ring-1 ring-navy-900/[0.07] backdrop-blur">
                <Icon name={isIconName(h.icon) ? h.icon : "shield"} className="size-4 text-accent-600" /> {h.text}
              </li>
            ))}
          </ul>
        </Container>
      </section>
      {copy.ticker.length > 0 && <Ticker messages={copy.ticker} />}
      <Container className="pt-8 pb-24 sm:pt-10">
        <PricingProvider pricing={pricing}>
          <Suspense fallback={<QuoteWizard />}>
            <WizardWithPreset searchParams={searchParams} />
          </Suspense>
        </PricingProvider>
      </Container>
    </div>
  );
  return <CmsPage slug="get-a-quote" before={wizard} />;
}
