import Link from "next/link";
import { notFound } from "next/navigation";
import { getProject, getProjects, getSite } from "@/lib/cms/queries";
import { buildMetadata } from "@/lib/cms/metadata";
import { Icon, type IconName } from "@/components/ui/icon";
import { Container } from "@/components/ui/primitives";
import { DetailHero, breadcrumbJsonLd } from "@/components/blocks/DetailHero";
import { CtaBlock } from "@/components/blocks/ContentBlocks";
import { JsonLd } from "@/components/seo/JsonLd";
import { CmsImage } from "@/components/ui/cms-image";
import { ProjectPhotos } from "@/components/projects/ProjectPhotos";

const monthFmt = new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const completed = (d: string | null) => (d ? monthFmt.format(new Date(`${d}T00:00:00Z`)) : null);

/** Published projects are prerendered; new ones render on first visit and are then cached. */
export async function generateStaticParams() {
  const projects = await getProjects();
  // Cache Components needs at least one param to validate the route at build time.
  return projects.length ? projects.map((p) => ({ slug: p.slug })) : [{ slug: "__none__" }];
}

export async function generateMetadata({ params }: PageProps<"/our-work/[slug]">) {
  const { slug } = await params;
  const [site, project] = await Promise.all([getSite(), getProject(slug)]);
  if (!project) notFound(); // real 404 status for crawlers (metadata is blocking for bots)
  const where = project.location ? ` in ${project.location}` : "";
  return buildMetadata(site, {
    path: `/our-work/${slug}`,
    title: `${project.title}${where}`,
    description:
      project.summary ||
      `${project.title}${where}: photos of an air conditioning job by ${site.name}.${project.systemDetails ? ` ${project.systemDetails}.` : ""}`,
    ogImage: project.images[0]?.url,
  });
}

// No <Suspense> around the content: known slugs (generateStaticParams) prerender with their H1 and copy
// inside <main>, instead of a skeleton that is swapped for hidden streamed HTML (which also shifted the
// footer, CLS 0.30). Unknown slugs never get here: proxy.ts answers them with a 404.
export default function ProjectPage({ params }: PageProps<"/our-work/[slug]">) {
  return <ProjectPageContent params={params} />;
}

async function ProjectPageContent({ params }: { params: PageProps<"/our-work/[slug]">["params"] }) {
  const { slug } = await params;
  const [site, project, all] = await Promise.all([getSite(), getProject(slug), getProjects()]);
  if (!project) notFound();
  const path = `/our-work/${slug}`;
  const when = completed(project.completedOn);
  // Same category first, then the most recent others.
  const others = all.filter((p) => p.slug !== slug && p.images.length > 0);
  const more = [...others.filter((p) => project.category && p.category === project.category), ...others.filter((p) => !project.category || p.category !== project.category)].slice(0, 3);
  const paragraphs = project.description.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  const facts: { icon: IconName; label: string; value: React.ReactNode }[] = [
    ...(project.location ? [{ icon: "mapPin" as const, label: "Location", value: project.location }] : []),
    ...(project.systemDetails ? [{ icon: "snowflake" as const, label: "What we fitted", value: project.systemDetails }] : []),
    ...(project.service
      ? [
          {
            icon: "wrench" as const,
            label: "Service",
            value: (
              <Link href={`/services/${project.service.slug}`} className="text-brand-600 underline-offset-4 hover:underline">
                {project.service.name}
              </Link>
            ),
          },
        ]
      : []),
    ...(project.category ? [{ icon: "building" as const, label: "Type", value: project.category }] : []),
    ...(when ? [{ icon: "calendar" as const, label: "Completed", value: when }] : []),
  ];

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "ImageGallery",
            name: project.title,
            description: project.summary || undefined,
            url: `${site.url}${path}`,
            dateModified: project.updatedAt,
            ...(project.location ? { contentLocation: { "@type": "Place", name: project.location } } : {}),
            creator: { "@id": `${site.url}/#business` },
            image: project.images.map((img) => ({
              "@type": "ImageObject",
              contentUrl: img.url,
              ...(img.alt ? { caption: img.alt } : {}),
              ...(img.width && img.height ? { width: img.width, height: img.height } : {}),
            })),
          },
          breadcrumbJsonLd(site.url, [
            { name: "Home", path: "/" },
            { name: "Our Work", path: "/our-work" },
            { name: project.title, path },
          ]),
        ]}
      />
      <DetailHero
        actions={false}
        crumbs={[{ label: "Home", href: "/" }, { label: "Our Work", href: "/our-work" }, { label: project.title }]}
        title={project.title}
      >
        {project.summary && <p>{project.summary}</p>}
        <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-base text-ink/70">
          {project.category && (
            <span className="rounded-full bg-navy-900 px-3 py-1 text-sm font-bold tracking-wide text-white uppercase">{project.category}</span>
          )}
          {project.location && (
            <span className="flex items-center gap-1.5">
              <Icon name="mapPin" className="size-4" /> {project.location}
            </span>
          )}
          {when && (
            <span className="flex items-center gap-1.5">
              <Icon name="calendar" className="size-4" /> {when}
            </span>
          )}
        </p>
      </DetailHero>

      <section className="bg-white pt-12 pb-16 sm:pt-16 sm:pb-24">
        <Container>
          <ProjectPhotos
            images={project.images}
            title={project.title}
            details={[project.location, project.systemDetails].filter(Boolean).join(" · ") || undefined}
          />

          <div className="mt-14 grid gap-12 lg:grid-cols-[1fr_22rem] lg:gap-16">
            <div>
              <h2 className="font-display text-3xl font-extrabold tracking-tight text-navy-900">About this job</h2>
              {paragraphs.length ? (
                <div className="mt-6 space-y-5 text-lg leading-relaxed text-ink/85">
                  {paragraphs.map((p, i) => (
                    <p key={i} className="whitespace-pre-line">
                      {p}
                    </p>
                  ))}
                </div>
              ) : (
                <p className="mt-6 text-lg leading-relaxed text-ink/85">
                  {project.summary ? project.summary.replace(/([^.!?])$/, "$1.") : `Another tidy installation by the ${site.name} team.`} Want something similar? Get an instant price online
                  and we’ll arrange a free survey.
                </p>
              )}
            </div>
            {facts.length > 0 && (
              <aside aria-label="Job details" className="h-fit rounded-[1.25rem] bg-ice p-7">
                <h2 className="font-display text-xl font-bold text-navy-900">Job details</h2>
                <dl className="mt-5 grid gap-5">
                  {facts.map((f) => (
                    <div key={f.label} className="flex gap-3.5">
                      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-brand-600 shadow-sm">
                        <Icon name={f.icon} className="size-5" />
                      </span>
                      <div>
                        <dt className="text-sm font-medium text-ink/60">{f.label}</dt>
                        <dd className="text-lg font-semibold text-navy-900">{f.value}</dd>
                      </div>
                    </div>
                  ))}
                </dl>
              </aside>
            )}
          </div>
        </Container>
      </section>

      {more.length > 0 && (
        <section className="bg-[#f7f8fa] py-16 sm:py-20" aria-labelledby="more-work">
          <Container>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <h2 id="more-work" className="font-display text-3xl font-extrabold tracking-tight text-navy-900">
                More of our <em className="text-accent-600 not-italic">work</em>
              </h2>
              <Link href="/our-work" className="inline-flex items-center gap-1.5 text-lg font-semibold text-brand-600 hover:underline">
                See all projects <Icon name="arrowRight" className="size-5" />
              </Link>
            </div>
            <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {more.map((p) => (
                <li key={p.slug}>
                  <Link
                    href={`/our-work/${p.slug}`}
                    className="group block overflow-hidden rounded-[1.25rem] bg-white shadow-sm ring-1 ring-black/5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl focus-visible:ring-4 focus-visible:ring-ring/60 focus-visible:outline-none"
                  >
                    <div className="relative aspect-[4/3] overflow-hidden bg-navy-900">
                      <CmsImage
                        src={p.images[0].url}
                        alt={p.images[0].alt || p.title}
                        fill
                        sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                        className="object-cover transition-transform duration-700 group-hover:scale-[1.05]"
                        style={{ objectPosition: `${p.images[0].focalX}% ${p.images[0].focalY}%` }}
                      />
                    </div>
                    <div className="p-6">
                      <h3 className="font-display text-xl font-bold text-navy-900 group-hover:text-brand-600">{p.title}</h3>
                      {p.location && (
                        <p className="mt-2 flex items-center gap-1.5 text-ink/70">
                          <Icon name="mapPin" className="size-4" /> {p.location}
                        </p>
                      )}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          </Container>
        </section>
      )}

      <CtaBlock
        site={site}
        block={{
          id: "project-cta",
          type: "cta",
          hidden: false,
          title: "Want Results Like These?",
          text: "Get an instant price online, then book your free, no-obligation survey.",
          ctas: [
            { label: "Get a quote", href: "/get-a-quote", variant: "primary" },
            { label: "{phone}", href: "{phoneHref}", variant: "dark" },
          ],
        }}
      />
    </>
  );
}
