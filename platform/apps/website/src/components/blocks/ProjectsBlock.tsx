import type { Block } from "@nxtgen/landing-page-contract";
import type { SiteView } from "@/lib/cms/site-view";
import { getProjects } from "@/lib/cms/queries";
import { ButtonLink, Container, SectionHeading } from "@/components/ui/primitives";
import { Icon } from "@/components/ui/icon";
import { JsonLd } from "@/components/seo/JsonLd";
import { ProjectGallery } from "@/components/projects/ProjectGallery";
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
    <section id={block.anchor ?? (isGalleryPage ? "projects" : "our-work")} className="bg-[#f7f8fa] py-20 sm:py-28">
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
        ) : (
          <ProjectGallery projects={projects} showFilters={block.showFilters} />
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
