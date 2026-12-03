"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import type { PublicProject } from "@nxtgen/landing-page-contract";
import { CmsImage } from "@/components/ui/cms-image";
import { Icon } from "@/components/ui/icon";
import { revealDelay } from "@/components/ui/primitives";
import { Lightbox } from "./Lightbox";

const ALL = "All";

/**
 * Showcase grid: a large lead project and a bento of the rest, optional category chips, and a
 * lightbox to flick through a project's photos without leaving the page. Every card is a real
 * link to the project page, so it works without JavaScript and for search engines.
 */
export function ProjectGallery({ projects, showFilters }: { projects: PublicProject[]; showFilters: boolean }) {
  const [category, setCategory] = useState(ALL);
  const [open, setOpen] = useState<{ project: PublicProject; index: number } | null>(null);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of projects) if (p.category) counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    return [...counts.entries()].sort((a, b) => b[1] - a[1]);
  }, [projects]);
  const visible = category === ALL ? projects : projects.filter((p) => p.category === category);
  // A big lead card only when there are enough cards around it to fill the rows.
  const lead = visible.length >= 4;

  return (
    <>
      {showFilters && categories.length > 1 && (
        <div role="group" aria-label="Filter projects" className="mt-10 flex flex-wrap justify-center gap-2.5" data-reveal="up">
          {[[ALL, projects.length] as const, ...categories].map(([name, n]) => (
            <button
              key={name}
              type="button"
              aria-pressed={category === name}
              onClick={() => setCategory(name)}
              className={`rounded-full px-5 py-2.5 text-base font-semibold transition-all focus-visible:ring-4 focus-visible:ring-ring/60 focus-visible:outline-none ${
                category === name ? "bg-navy-900 text-white shadow-lg" : "bg-white text-navy-900 ring-1 ring-black/10 hover:-translate-y-0.5 hover:ring-navy-900/40"
              }`}
            >
              {name}
              <span className={`ml-2 text-sm tabular-nums ${category === name ? "text-white/70" : "text-ink/50"}`}>{n}</span>
            </button>
          ))}
        </div>
      )}

      <ul
        key={category}
        className="mt-12 grid gap-5 sm:grid-cols-2 lg:auto-rows-[17rem] lg:grid-flow-dense lg:grid-cols-3 lg:gap-6"
        aria-live="polite"
      >
        {visible.map((p, i) => {
          const cover = p.images[0];
          const big = lead && i === 0;
          return (
            <li
              key={p.slug}
              data-reveal="pop"
              style={revealDelay((i % 3) * 100)}
              className={`animate-fade-up ${big ? "sm:col-span-2 lg:row-span-2" : ""}`}
            >
              <Link
                href={`/our-work/${p.slug}`}
                onClick={(e) => {
                  // Open the lightbox in place; modified clicks (new tab) keep the normal link.
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0 || !cover) return;
                  e.preventDefault();
                  setOpen({ project: p, index: 0 });
                }}
                className="group relative block aspect-[4/3] h-full w-full overflow-hidden rounded-[1.25rem] bg-navy-900 shadow-md ring-1 ring-black/5 transition-shadow duration-300 hover:shadow-2xl focus-visible:ring-4 focus-visible:ring-ring/70 focus-visible:outline-none lg:aspect-auto"
              >
                {cover && (
                  <CmsImage
                    src={cover.url}
                    alt={cover.alt || p.title}
                    fill
                    sizes={big ? "(min-width: 1024px) 66vw, 100vw" : "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"}
                    className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.06]"
                    style={{ objectPosition: `${cover.focalX}% ${cover.focalY}%` }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-navy-950/90 via-navy-950/25 to-transparent" aria-hidden="true" />

                <div className="absolute top-4 right-4 left-4 flex items-start justify-between gap-2">
                  {p.category ? (
                    <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-bold tracking-wide text-navy-900 uppercase">{p.category}</span>
                  ) : (
                    <span />
                  )}
                  {p.images.length > 1 && (
                    <span className="flex items-center gap-1.5 rounded-full bg-navy-950/60 px-3 py-1 text-sm font-medium text-white backdrop-blur">
                      <Icon name="camera" className="size-4" /> {p.images.length}
                    </span>
                  )}
                </div>

                <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-6">
                  <h3 className={`font-display leading-snug font-bold text-white ${big ? "text-2xl sm:text-3xl" : "text-xl"}`}>{p.title}</h3>
                  <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.95rem] text-white/85">
                    {p.location && (
                      <span className="flex items-center gap-1.5">
                        <Icon name="mapPin" className="size-4" /> {p.location}
                      </span>
                    )}
                    {big && p.systemDetails && <span>{p.systemDetails}</span>}
                  </p>
                  {big && p.summary && <p className="mt-3 line-clamp-2 max-w-xl text-base text-white/80">{p.summary}</p>}
                  <span className="mt-4 inline-flex translate-y-2 items-center gap-1.5 text-sm font-semibold text-brand-200 opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                    View photos <Icon name="arrowRight" className="size-4" />
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>

      <Lightbox
        images={open?.project.images ?? []}
        index={open?.index ?? null}
        onIndex={(index) => setOpen((o) => (o ? { ...o, index } : o))}
        onClose={() => setOpen(null)}
        title={open?.project.title ?? ""}
        details={open ? [open.project.location, open.project.systemDetails].filter(Boolean).join(" · ") : undefined}
        href={open ? `/our-work/${open.project.slug}` : undefined}
      />
    </>
  );
}
