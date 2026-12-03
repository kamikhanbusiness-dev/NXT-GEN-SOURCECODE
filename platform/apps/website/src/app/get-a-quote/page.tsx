import { getQuoteForm, getSite } from "@/lib/cms/queries";
import { Icon, isIconName } from "@/components/ui/icon";
import { Card } from "@/components/ui/card";
import { ButtonLink, Container, Stars } from "@/components/ui/primitives";
import { QuoteForm } from "@/components/quote/QuoteForm";
import { Ticker } from "@/components/interactive/Ticker";
import { CmsPage, pageMetadata } from "@/components/blocks/CmsPage";
import { Emphasis } from "@/components/blocks/shared";

/** Title/description from the CMS (Website → Pages → Get a Quote); any blocks added there show below the form. */
export const generateMetadata = () => pageMetadata("get-a-quote");

/**
 * The quotation request form. Its fields come from the admin portal (Form designer → "Get a quote"),
 * and each request lands in Sales → Quotations for the owner to review.
 */
export default async function QuotePage() {
  const [site, form] = await Promise.all([getSite(), getQuoteForm()]);
  const copy = site.content.quotePage;
  const phone = site.phone ? { display: site.phone, href: site.phoneHref } : undefined;
  const page = (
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
        {form ? (
          <QuoteForm form={form} phone={phone} />
        ) : (
          <Card className="mx-auto max-w-2xl gap-0 rounded-3xl p-8 text-center text-base shadow-xl shadow-navy-900/5 ring-black/5 sm:p-12">
            <h2 className="text-2xl font-bold">Online requests are paused</h2>
            <p className="mt-3 text-slate-600">Call us and we&apos;ll arrange a free visit and a fixed quotation.</p>
            {phone && (
              <div className="mt-6">
                <ButtonLink href={phone.href} icon="phone">
                  {phone.display}
                </ButtonLink>
              </div>
            )}
          </Card>
        )}
      </Container>
    </div>
  );
  return <CmsPage slug="get-a-quote" before={page} />;
}
