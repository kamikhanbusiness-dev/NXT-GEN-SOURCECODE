"use client";

import { useState } from "react";
import type { PublicProjectImage } from "@nxtgen/landing-page-contract";
import { CmsImage } from "@/components/ui/cms-image";
import { Icon } from "@/components/ui/icon";
import { Lightbox } from "./Lightbox";

/**
 * How a side photo fills the 2 × 2 area right of the cover (md+ grid of 4 columns × 2 rows):
 * 1 photo fills it, 2 stack as wide strips, 3 = two squares over one strip, 4 = four squares.
 */
function sideSpan(count: number, j: number) {
  if (count === 1) return "md:col-span-2 md:row-span-2";
  if (count === 2 || (count === 3 && j === 2)) return "md:col-span-2";
  return "";
}

/** Photo mosaic for a project page: the cover large, up to four more beside it, all in the lightbox. */
export function ProjectPhotos({ images, title, details }: { images: PublicProjectImage[]; title: string; details?: string }) {
  const [index, setIndex] = useState<number | null>(null);
  if (images.length === 0) return null;
  const side = images.slice(1, 5);
  const more = images.length - 1 - side.length;

  const tile = (img: PublicProjectImage, i: number, className: string, sizes: string, priority = false, overlay?: string) => (
    <button
      key={img.url}
      type="button"
      onClick={() => setIndex(i)}
      aria-label={`Open photo ${i + 1} of ${images.length}${img.alt ? `: ${img.alt}` : ""}`}
      className={`group relative overflow-hidden bg-navy-900 focus-visible:z-10 focus-visible:ring-4 focus-visible:ring-ring/70 focus-visible:outline-none ${className}`}
    >
      <CmsImage
        src={img.url}
        alt={img.alt || title}
        fill
        priority={priority}
        sizes={sizes}
        className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
        style={{ objectPosition: `${img.focalX}% ${img.focalY}%` }}
      />
      {overlay && (
        <span className="absolute inset-0 grid place-items-center bg-navy-950/55 font-display text-xl font-bold text-white">{overlay}</span>
      )}
    </button>
  );

  return (
    <>
      <div
        className={`grid gap-2 overflow-hidden rounded-[1.25rem] sm:gap-3 ${
          side.length ? "aspect-[4/3] sm:aspect-[16/9] md:grid-cols-4 md:grid-rows-2" : "aspect-[16/9]"
        }`}
      >
        {tile(images[0], 0, side.length ? "md:col-span-2 md:row-span-2" : "", side.length ? "(min-width: 768px) 50vw, 100vw" : "100vw", true)}
        {side.map((img, j) =>
          tile(
            img,
            j + 1,
            `hidden md:block ${sideSpan(side.length, j)}`,
            "25vw",
            false,
            j === side.length - 1 && more > 0 ? `+${more} more` : undefined,
          ),
        )}
      </div>
      {images.length > 1 && (
        <button
          type="button"
          onClick={() => setIndex(0)}
          className="mt-4 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-base font-semibold text-navy-900 shadow-sm ring-1 ring-black/10 transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-4 focus-visible:ring-ring/60 focus-visible:outline-none"
        >
          <Icon name="camera" className="size-5" /> View all {images.length} photos
        </button>
      )}
      <Lightbox images={images} index={index} onIndex={setIndex} onClose={() => setIndex(null)} title={title} details={details} />
    </>
  );
}
