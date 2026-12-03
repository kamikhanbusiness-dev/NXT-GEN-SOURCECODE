"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { PublicProjectImage } from "@nxtgen/landing-page-contract";
import { CmsImage } from "@/components/ui/cms-image";
import { Icon } from "@/components/ui/icon";

/**
 * Full-screen photo viewer. A native <dialog> (focus is trapped, Esc closes, the page behind is inert).
 * Arrow keys, on-screen arrows, swipe and the thumbnail strip move between photos.
 */
export function Lightbox({
  images,
  index,
  onIndex,
  onClose,
  title,
  details,
  href,
}: {
  images: PublicProjectImage[];
  /** null = closed */
  index: number | null;
  onIndex: (i: number) => void;
  onClose: () => void;
  title: string;
  details?: string;
  /** Link to the project's own page (shown when browsing from the gallery) */
  href?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const thumbs = useRef<HTMLOListElement>(null);
  const [touchX, setTouchX] = useState<number | null>(null);
  const open = index !== null;
  const count = images.length;
  const current = open ? images[index] : undefined;
  const go = (d: number) => index !== null && count > 1 && onIndex((index + d + count) % count);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  // Keep the active thumbnail in view.
  useEffect(() => {
    if (index === null) return;
    thumbs.current?.children[index]?.scrollIntoView({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [index]);

  return (
    <dialog
      ref={ref}
      aria-label={`${title}: photos`}
      onClose={onClose}
      onCancel={onClose}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") go(1);
        else if (e.key === "ArrowLeft") go(-1);
      }}
      onClick={(e) => {
        // Clicking the dark backdrop (the dialog itself, not its content) closes it.
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-dvw max-w-none bg-navy-950/96 p-0 text-white backdrop:bg-navy-950/80 open:flex open:flex-col"
    >
      {current && (
        <>
          <header className="flex items-center gap-4 px-4 py-3 sm:px-6">
            <p className="min-w-0 flex-1 truncate font-display text-base font-bold sm:text-lg">
              {title}
              {count > 1 && (
                <span className="ml-3 text-sm font-medium text-white/60 tabular-nums">
                  {index! + 1} / {count}
                </span>
              )}
            </p>
            {href && (
              <Link
                href={href}
                onClick={onClose}
                className="hidden items-center gap-1.5 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold transition-colors hover:bg-white/20 sm:inline-flex"
              >
                View project <Icon name="arrowRight" className="size-4" />
              </Link>
            )}
            <button
              type="button"
              onClick={onClose}
              autoFocus
              aria-label="Close photos"
              className="grid size-11 place-items-center rounded-full bg-white/10 transition-colors hover:bg-white/20 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none"
            >
              <Icon name="x" className="size-6" />
            </button>
          </header>

          <div
            className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-20"
            onClick={(e) => e.target === e.currentTarget && onClose()}
            onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchX === null) return;
              const dx = e.changedTouches[0].clientX - touchX;
              if (Math.abs(dx) > 45) go(dx < 0 ? 1 : -1);
              setTouchX(null);
            }}
          >
            <figure className="flex h-full max-h-full w-full flex-col items-center justify-center gap-3">
              <CmsImage
                key={current.url}
                src={current.url}
                alt={current.alt || title}
                width={current.width ?? 1600}
                height={current.height ?? 1200}
                sizes="100vw"
                priority
                className="h-auto max-h-[calc(100dvh-13rem)] w-auto max-w-full animate-fade-up rounded-lg object-contain shadow-2xl"
              />
              {(current.alt || details) && (
                <figcaption className="max-w-2xl px-4 text-center text-sm text-white/75 sm:text-base">
                  {current.alt || details}
                </figcaption>
              )}
            </figure>
            {count > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => go(-1)}
                  aria-label="Previous photo"
                  className="absolute left-2 grid size-12 place-items-center rounded-full bg-white/10 backdrop-blur transition-colors hover:bg-white/25 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none sm:left-5"
                >
                  <Icon name="arrowLeft" className="size-6" />
                </button>
                <button
                  type="button"
                  onClick={() => go(1)}
                  aria-label="Next photo"
                  className="absolute right-2 grid size-12 place-items-center rounded-full bg-white/10 backdrop-blur transition-colors hover:bg-white/25 focus-visible:ring-4 focus-visible:ring-white/40 focus-visible:outline-none sm:right-5"
                >
                  <Icon name="arrowRight" className="size-6" />
                </button>
              </>
            )}
          </div>

          {count > 1 && (
            <ol ref={thumbs} className="flex shrink-0 gap-2 overflow-x-auto px-4 py-3 [scrollbar-width:thin] sm:justify-center sm:px-6" aria-label="All photos">
              {images.map((img, i) => (
                <li key={img.url} className="shrink-0">
                  <button
                    type="button"
                    onClick={() => onIndex(i)}
                    aria-label={`Photo ${i + 1}${img.alt ? `: ${img.alt}` : ""}`}
                    aria-current={i === index ? "true" : undefined}
                    className={`relative block h-14 w-20 overflow-hidden rounded-md transition focus-visible:ring-4 focus-visible:ring-white/50 focus-visible:outline-none sm:h-16 sm:w-24 ${
                      i === index ? "opacity-100 ring-2 ring-white" : "opacity-50 hover:opacity-90"
                    }`}
                  >
                    <CmsImage
                      src={img.url}
                      alt=""
                      fill
                      sizes="96px"
                      className="object-cover"
                      style={{ objectPosition: `${img.focalX}% ${img.focalY}%` }}
                    />
                  </button>
                </li>
              ))}
            </ol>
          )}
        </>
      )}
    </dialog>
  );
}
