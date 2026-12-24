import Link from "next/link";
import type { Block, PublicProject } from "@nxtgen/landing-page-contract";
import type { SiteView } from "@/lib/cms/site-view";
import { getProjects } from "@/lib/cms/queries";
import { ButtonLink, Container, SectionHeading, revealDelay } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icon";
import { JsonLd } from "@/components/seo/JsonLd";
import { ProjectGallery } from "@/components/projects/ProjectGallery";
import { CmsImage } from "@/components/ui/cms-image";
import { Emphasis } from "./shared";

type B = Extract<Block, { type: "projects" }>;

/** "@nxtgenairconltd" from an Instagram profile URL, for the follow link. */
function instagramHandle(url: string | undefined) {
  const m = url?.match(/instagram\.com\/([A-Za-z0-9._]+)/);
  return m ? `@${m[1]}` : null;
}

/**
 * Our work (Website → Our work in the admin portal). On the home page it shows the featured projects
 * (or the latest ones while none is featured); on /our-work the full gallery with category filters.
 */
export async function ProjectsBlock({ block, site }: { block: B; site: SiteView }) {
  let projects = await getProjects(block.featuredOnly);
  if (block.featuredOnly && projects.length === 0) projects = await getProjects(false);
  projects = projects.filter((p) => p.images.length > 0).slice(0, block.limit);

  const instagram = site.social?.instagram;
  const handle = instagramHandle(instagram);
  const isGalleryPage = !block.showLink;

  // Home: nothing to show yet, so no empty section. Our Work page: say so, and point to Instagram.
  if (projects.length === 0 && !isGalleryPage) return null;

  return (
    <section id={block.anchor ?? (isGalleryPage ? "projects" : "our-work")} className={`py-section ${isGalleryPage ? "bg-ice" : "bg-white"}`}>
      {isGalleryPage && projects.length > 0 && (
        <JsonLd
          data={{
            "@context": "https://schema.org",
            "@type": "ImageGallery",
            name: `${site.name}: our work`,
            url: `${site.url}/our-work`,
            image: projects.slice(0, 24).map((p) => ({
              "@type": "ImageObject",
              contentUrl: p.images[0].url,
              name: p.title,
              ...(p.images[0].alt ? { caption: p.images[0].alt } : {}),
              ...(p.location ? { contentLocation: p.location } : {}),
            })),
          }}
        />
      )}
      <Container>
        <SectionHeading title={<Emphasis text={block.title} />} intro={block.intro || undefined} />

        {projects.length === 0 ? (
          <p data-reveal="up" className="mx-auto mt-12 max-w-xl rounded-2xl bg-white p-10 text-center text-lg text-ink/80 shadow-sm">
            We’re putting together photos of our latest installations.
            {instagram ? " In the meantime, see our recent jobs on Instagram." : " Call us and we’ll happily show you examples of our work."}
          </p>
        ) : isGalleryPage ? (
          <ProjectGallery projects={projects} showFilters={block.showFilters} />
        ) : (
          <RecentInstallations projects={projects} />
        )}

        {(block.showLink || instagram) && (
          <div data-reveal="up" className="mt-12 flex flex-col items-center justify-center gap-4 sm:flex-row">
            {block.showLink && (
              <ButtonLink href="/our-work" size="lg" icon="arrowRight">
                See all our work
              </ButtonLink>
            )}
            {instagram && (
              <a
                href={instagram}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex h-14 items-center gap-3 rounded-full bg-white px-6 text-lg font-semibold text-navy-900 shadow-sm ring-1 ring-black/10 transition-all hover:-translate-y-0.5 hover:shadow-lg focus-visible:ring-4 focus-visible:ring-ring/60 focus-visible:outline-none"
              >
                <span className="grid size-9 place-items-center rounded-full bg-gradient-to-tr from-[#f9ce34] via-[#ee2a7b] to-[#6228d7] text-white">
                  <Icon name="instagram" className="size-5" />
                </span>
                {handle ? `Follow ${handle}` : "Follow us on Instagram"}
              </a>
            )}
          </div>
        )}
      </Container>
    </section>
  );
}

/**
 * Home page: large photos with where it is and what was fitted underneath, so the work itself does the
 * talking. Two or four projects sit two across; three, five or six sit three across on wide screens.
 */
function RecentInstallations({ projects }: { projects: PublicProject[] }) {
  const three = projects.length % 2 === 1 || projects.length === 6;
  return (
    <ul className={`mt-12 grid gap-6 sm:grid-cols-2 lg:gap-8 ${three ? "lg:grid-cols-3" : ""}`}>
      {projects.map((p, i) => {
        const cover = p.images[0];
        return (
          <li key={p.slug} data-reveal="up" style={revealDelay((i % 3) * 90)}>
            <Link
              href={`/our-work/${p.slug}`}
              className="group block h-full overflow-hidden rounded-card bg-white shadow-soft ring-1 ring-navy-900/6 transition-[translate,box-shadow] duration-200 hover:-translate-y-1 hover:shadow-lift focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-brand-400"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-ice-200">
                <CmsImage
                  src={cover.url}
                  alt={cover.alt || p.title}
                  fill
                  sizes={three ? "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" : "(min-width: 640px) 50vw, 100vw"}
                  className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  style={{ objectPosition: `${cover.focalX}% ${cover.focalY}%` }}
                />
                {p.images.length > 1 && (
                  <span className="absolute top-4 right-4 flex items-center gap-1.5 rounded-full bg-navy-950/70 px-3 py-1 text-sm font-medium text-white">
                    <Icon name="camera" className="size-4" /> {p.images.length} photos
                  </span>
                )}
              </div>
              <div className="p-6 sm:p-7">
                <h3 className="font-display text-xl leading-snug font-bold text-navy-900 group-hover:text-brand-700 sm:text-2xl">{p.title}</h3>
                <dl className="mt-3 space-y-1.5 text-base text-ink/80">
                  {p.location && (
                    <div className="flex items-center gap-2">
                      <dt className="sr-only">Location</dt>
                      <Icon name="mapPin" className="size-4 shrink-0 text-accent-600" />
                      <dd>{p.location}</dd>
                    </div>
                  )}
                  {p.systemDetails && (
                    <div className="flex items-center gap-2">
                      <dt className="sr-only">System fitted</dt>
                      <Icon name="snowflake" className="size-4 shrink-0 text-brand-600" />
                      <dd>{p.systemDetails}</dd>
                    </div>
                  )}
                </dl>
              </div>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
