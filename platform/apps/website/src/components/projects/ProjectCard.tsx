import Link from "next/link";
import type { PublicProject } from "@nxtgen/landing-page-contract";
import { Icon } from "@/components/ui/icon";
import { CmsImage } from "@/components/ui/cms-image";

/** A project with its cover photo, linking to /our-work/{slug}. Used under a project page and on area pages. */
export function ProjectCard({ project: p }: { project: PublicProject }) {
  const cover = p.images[0];
  return (
    <Link
      href={`/our-work/${p.slug}`}
      className="group block h-full overflow-hidden rounded-[1.25rem] bg-white shadow-sm ring-1 ring-black/5 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl focus-visible:ring-4 focus-visible:ring-ring/60 focus-visible:outline-none"
    >
      {cover && (
        <div className="relative aspect-[4/3] overflow-hidden bg-navy-900">
          <CmsImage
            src={cover.url}
            alt={cover.alt || p.title}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-700 group-hover:scale-[1.05]"
            style={{ objectPosition: `${cover.focalX}% ${cover.focalY}%` }}
          />
        </div>
      )}
      <div className="p-6">
        <h3 className="font-display text-xl font-bold text-navy-900 group-hover:text-brand-600">{p.title}</h3>
        {p.location && (
          <p className="mt-2 flex items-center gap-1.5 text-ink/70">
            <Icon name="mapPin" className="size-4" /> {p.location}
          </p>
        )}
      </div>
    </Link>
  );
}
