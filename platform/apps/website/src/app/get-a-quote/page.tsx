import { Suspense } from "react";
import { getQuotePricing, getSite } from "@/lib/cms/queries";
import { Icon, isIconName } from "@/components/ui/icon";
import { Container, Stars } from "@/components/ui/primitives";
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
      <section className="pt-header bg-white pb-10 text-center">
        <Container>
          <h1 className="animate-fade-up font-display text-4xl font-extrabold tracking-tight sm:text-6xl [&_em]:not-italic [&_em]:text-accent-600">
            <Emphasis text={copy.title} />
          </h1>
          {copy.intro && <p className="mx-auto mt-5 max-w-2xl animate-fade-up text-xl text-ink/80 [animation-delay:100ms]">{copy.intro}</p>}
          <ul className="mt-6 flex animate-fade-up flex-wrap justify-center gap-x-6 gap-y-2 font-medium [animation-delay:200ms]">
            {site.rating && (
              <li className="flex items-center gap-2">
                <Stars className="size-5" /> {site.rating.value}/5 from {site.rating.count} reviews
              </li>
            )}
            {copy.highlights.map((h) => (
              <li key={h.text} className="flex items-center gap-2">
                <Icon name={isIconName(h.icon) ? h.icon : "shield"} className="size-5 text-accent-600" /> {h.text}
              </li>
            ))}
          </ul>
        </Container>
      </section>
      {copy.ticker.length > 0 && <Ticker messages={copy.ticker} />}
      <Container className="py-12 pb-24">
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
