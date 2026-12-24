import Link from "next/link";
import { getProjects, getService, getServices, getSite } from "@/lib/cms/queries";
import { buildMetadata } from "@/lib/cms/metadata";
import { formatFrom } from "@/lib/cms/format";
import { Icon } from "@/components/ui/icon";
import { Container, SectionHeading } from "@/components/ui/primitives";
import { DetailHero, breadcrumbJsonLd } from "@/components/blocks/DetailHero";
import { CtaBlock } from "@/components/blocks/ContentBlocks";
import { FaqSection } from "@/components/blocks/DataBlocks";
import { JsonLd } from "@/components/seo/JsonLd";
import { ProjectCard } from "@/components/projects/ProjectCard";

/**
 * Price guide (SEO audit 24 Dec 2026: "air conditioning cost" searches had no page to land on). Every price comes from
 * the services' published prices in the Hub (Content → Services → Pricing), so the guide always matches the service
 * pages and the estimator. The explanatory copy only uses facts already on the site.
 */
const PATH = "/air-conditioning-cost";

export async function generateMetadata() {
  const site = await getSite();
  return buildMetadata(site, {
    path: PATH,
    title: "Air Conditioning Cost Nottingham: Price Guide",
    description:
      "What air conditioning costs in Nottingham: installed prices for single rooms, multi-splits and cassettes, servicing and repairs, and what changes the price.",
  });
}

type Row = { service: string; slug: string; name: string; from: string; to: string | null; unit: string; features: string[] };

const unitNote: Record<string, string> = { per_unit: "per unit", per_hour: "per hour", per_day: "per day", per_kw: "per kW", per_room: "per room" };

export default async function CostGuidePage() {
  const [site, summaries, projects] = await Promise.all([getSite(), getServices(), getProjects()]);
  const details = (await Promise.all(summaries.map((s) => getService(s.slug)))).filter((d) => d !== null);
  const rows: Row[] = details.flatMap((d) =>
    d.pricing.map((p) => ({
      service: d.name,
      slug: d.slug,
      name: p.name,
      from: formatFrom(p.amountMinor, p.currency) ?? "",
      to: p.maxAmountMinor ? formatFrom(p.maxAmountMinor, p.currency) : null,
      unit: p.unit,
      features: p.features,
    })),
  );
  const install = details.find((d) => d.slug === "installation");
  const single = install?.pricing.find((p) => p.isDefault) ?? install?.pricing[0];
  const multi = install?.pricing.find((p) => p !== single);
  const servicing = details.find((d) => d.slug === "servicing")?.pricing[0];
  const repair = details.find((d) => d.slug === "repairs")?.pricing[0];
  const loft = projects.find((p) => p.slug === "loft-bedroom-air-conditioning");
  const recent = projects.filter((p) => p.images.length > 0).slice(0, 3);
  const money = (minor?: number | null, currency = "GBP") => (minor ? formatFrom(minor, currency) : null);

  // The direct answer, built from live prices (first thing on the page, so it can be quoted as-is).
  const answer = [
    single &&
      `A single-room wall-mounted air conditioning system from ${site.name} costs from ${money(single.amountMinor, single.currency)}${single.maxAmountMinor ? ` to around ${money(single.maxAmountMinor, single.currency)}` : ""} installed.`,
    multi && `A two-room multi-split starts from ${money(multi.amountMinor, multi.currency)}.`,
    "The exact price depends on the unit size, the brand and how far apart the indoor and outdoor units are, and it is confirmed in writing after a free survey.",
  ]
    .filter(Boolean)
    .join(" ");

  const faqs = [
    {
      q: "How much does it cost to install air conditioning in one room?",
      a: single
        ? `From ${money(single.amountMinor, single.currency)} installed for a wall-mounted system in one room${single.maxAmountMinor ? `, and up to around ${money(single.maxAmountMinor, single.currency)} for larger units or longer pipe runs` : ""}. You get a fixed price in writing after a free survey.`
        : "It depends on the room and the unit. Use the online estimator for a price range, then book a free survey for a fixed price.",
    },
    {
      q: "Is the online estimate the final price?",
      a: "No. The estimator gives a price range in a couple of minutes, before you give us any details. Your fixed price is confirmed in writing after a free survey, before any work starts.",
    },
    {
      q: "Do you charge for the survey?",
      a: "No. The survey is free and there is no obligation to go ahead.",
    },
    ...(servicing
      ? [
          {
            q: "How much does an air conditioning service cost?",
            a: `An annual service is ${money(servicing.amountMinor, servicing.currency)}. It covers cleaning the filters and coils, an anti-bacterial treatment, refrigerant pressure checks and a written performance report.`,
          },
        ]
      : []),
    ...(repair
      ? [
          {
            q: "How much does an air conditioning repair cost?",
            a: `A diagnostic call-out is ${money(repair.amountMinor, repair.currency)}. We find the fault and tell you what the repair will cost before any further work.`,
          },
        ]
      : []),
  ];

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "WebPage",
            name: "Air conditioning cost in Nottingham",
            url: `${site.url}${PATH}`,
            description: answer,
            about: { "@id": `${site.url}/#business` },
            inLanguage: "en-GB",
          },
          breadcrumbJsonLd(site.url, [
            { name: "Home", path: "/" },
            { name: "Air conditioning cost", path: PATH },
          ]),
        ]}
      />
      <DetailHero
        crumbs={[{ label: "Home", href: "/" }, { label: "Air conditioning cost" }]}
        title={
          <>
            How much does air conditioning <em>cost</em> in Nottingham?
          </>
        }
      >
        <p>{answer}</p>
      </DetailHero>

      <section className="bg-white py-20 sm:py-24" aria-labelledby="price-table">
        <Container className="max-w-4xl">
          <h2 id="price-table" className="font-display text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">
            Our prices
          </h2>
          <p className="mt-4 text-lg text-ink/75">Installed prices for homes and businesses across Nottingham and Nottinghamshire.</p>
          <div className="mt-8 overflow-x-auto rounded-2xl ring-1 ring-navy-900/10">
            <table className="w-full min-w-[34rem] text-left text-base">
              <thead className="bg-slate-50 text-sm text-ink/70">
                <tr>
                  <th scope="col" className="px-5 py-3 font-semibold">Service</th>
                  <th scope="col" className="px-5 py-3 font-semibold">What you get</th>
                  <th scope="col" className="px-5 py-3 text-right font-semibold">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-900/[0.06]">
                {rows.map((r) => (
                  <tr key={`${r.slug}-${r.name}`}>
                    <td className="px-5 py-4 align-top">
                      <Link href={`/services/${r.slug}`} className="font-semibold text-navy-900 underline decoration-navy-900/20 underline-offset-4 hover:decoration-navy-900">
                        {r.service}
                      </Link>
                    </td>
                    <td className="px-5 py-4 align-top text-ink/80">
                      {r.name}
                      {r.features.length > 0 && <span className="block text-sm text-ink/60">{r.features.join(" · ")}</span>}
                    </td>
                    <td className="px-5 py-4 text-right align-top font-semibold whitespace-nowrap text-navy-900 tabular-nums">
                      {r.unit === "from" || r.to ? "from " : ""}
                      {r.from}
                      {r.to && <span className="font-normal text-ink/60"> – {r.to}</span>}
                      {unitNote[r.unit] && <span className="block text-sm font-normal text-ink/60">{unitNote[r.unit]}</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 flex gap-2 text-sm text-ink/65">
            <Icon name="info" className="mt-0.5 size-4 shrink-0" /> Online prices are estimates. Your fixed price is confirmed in writing after a free survey.
          </p>
        </Container>
      </section>

      <section className="bg-ice py-20 sm:py-24">
        <Container className="max-w-4xl space-y-6 text-lg leading-relaxed text-ink/85">
          <h2 className="font-display text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">What changes the price</h2>
          <ul className="space-y-3">
            {[
              ["Unit size", "Each room needs a unit sized for its floor area, windows and how much sun it gets. A bigger room or a sunny loft needs more capacity."],
              ["Brand and model", "Premium models cost more, for features such as quieter running or WindFree cooling that avoids blowing air straight at you."],
              ["Pipe run", "The further apart the indoor and outdoor units are, and the harder the route between them, the more pipework, trunking and time the job takes."],
              ["Outdoor unit position", "A unit on the ground is the simplest. Wall brackets, especially high up under the eaves, take more work."],
              ["Number of rooms", "A multi-split runs several indoor units from one outdoor unit, which usually costs less than separate systems for each room."],
            ].map(([t, d]) => (
              <li key={t} className="flex items-start gap-3">
                <Icon name="check" className="mt-1.5 size-4 shrink-0 text-secondary" strokeWidth={3} />
                <span>
                  <strong className="font-semibold text-navy-900">{t}.</strong> {d}
                </span>
              </li>
            ))}
          </ul>
          <h2 className="pt-6 font-display text-3xl font-extrabold tracking-tight text-navy-900 sm:text-4xl">How to get your exact price</h2>
          <ol className="list-decimal space-y-3 pl-6 marker:font-semibold marker:text-navy-900">
            <li>
              <Link href="/get-a-quote" className="font-semibold text-brand-700 underline decoration-brand-700/30 underline-offset-4">
                Get an instant estimate
              </Link>{" "}
              online in about two minutes, before you give us any details.
            </li>
            <li>Book a free survey. We measure each room and agree where the units will go.</li>
            <li>Get your fixed price in writing, so you know the cost before any work starts.</li>
          </ol>
          {loft && (
            <p>
              Thinking about a loft room? Lofts heat up fastest because they sit right under the roof. See the{" "}
              <Link href={`/our-work/${loft.slug}`} className="font-semibold text-brand-700 underline decoration-brand-700/30 underline-offset-4">
                loft bedroom we fitted in West Bridgford
              </Link>
              .
            </p>
          )}
        </Container>
      </section>

      {recent.length > 0 && (
        <section className="bg-white py-20 sm:py-24">
          <Container>
            <SectionHeading title={<>Recent jobs</>} intro="Real installations around Nottingham, with what was fitted." />
            <ul className="mt-12 grid gap-7 sm:grid-cols-2 lg:grid-cols-3">
              {recent.map((p) => (
                <li key={p.slug}>
                  <ProjectCard project={p} detailed />
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      <FaqSection title="Air conditioning cost *questions*" list={faqs} site={site} />

      <CtaBlock
        site={site}
        block={{
          id: "cost-cta",
          type: "cta",
          hidden: false,
          title: "See your price in *two minutes*",
          text: site.content.serviceCta.text,
          ctas: [
            { label: "Get an instant estimate", href: "/get-a-quote", variant: "primary" },
            { label: "{phone}", href: "{phoneHref}", variant: "dark" },
          ],
        }}
      />
    </>
  );
}
