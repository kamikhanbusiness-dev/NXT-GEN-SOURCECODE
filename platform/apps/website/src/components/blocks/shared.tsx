import { Fragment } from "react";
import Image from "next/image";
import { splitEmphasis, type BlockMedia, type Cta } from "@nxtgen/landing-page-contract";
import type { SiteView } from "@/lib/cms/site-view";
import { Scene } from "@/components/illustrations/Scenes";
import { CoverageMap } from "@/components/illustrations/CoverageMap";
import { cn } from "@/lib/utils";

/** CMS titles mark highlighted words with *asterisks*; rendered as <em> (styled brand red). */
export function Emphasis({ text }: { text: string }) {
  return (
    <>
      {splitEmphasis(text).map((part, i) => (
        <Fragment key={i}>{part.em ? <em>{part.text}</em> : part.text}</Fragment>
      ))}
    </>
  );
}

/**
 * Rich text from the CMS. The API sanitises it against an allow-list before storing it,
 * so it is safe to render as HTML.
 */
export function RichText({ html, className }: { html: string; className?: string }) {
  if (!html) return null;
  return <div className={cn("cms-rich", className)} dangerouslySetInnerHTML={{ __html: html }} />;
}

/** Replaces {phone}/{phoneHref} tokens with the number from Site settings. */
export function resolveCta(cta: Cta, site: SiteView): Cta {
  return {
    ...cta,
    label: cta.label.replaceAll("{phone}", site.phone),
    href: cta.href === "{phoneHref}" ? site.phoneHref : cta.href,
  };
}

export const ctaVariant = (v: Cta["variant"]) => (v === "primary" ? undefined : v);

/** Built-in scene, library illustration, the coverage map, or an uploaded image. */
export function BlockArt({ media, priority }: { media: BlockMedia; priority?: boolean }) {
  if (media.kind === "scene") return <Scene name={media.name} />;
  if (media.kind === "illustration") {
    // Library artwork (public/illustrations, sanitised SVG). Plain <img>: SVGs need no optimising.
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/illustrations/${media.name}.svg`} alt={media.alt} loading={priority ? "eager" : "lazy"} decoding="async" className="mx-auto h-auto w-full max-w-[560px] select-none" />
    );
  }
  if (media.kind === "map") {
    return (
      <div className="rounded-[2rem] bg-white/80 p-2 shadow-lift ring-1 ring-navy-900/8">
        <div className="aspect-[4/3] overflow-hidden rounded-[1.5rem]">
          <CoverageMap />
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-[2rem] bg-white/80 p-2 shadow-lift ring-1 ring-navy-900/8">
    <Image
      src={media.url}
      alt={media.alt}
      width={media.width ?? 1200}
      height={media.height ?? 900}
      priority={priority}
      sizes="(min-width: 1024px) 45vw, 100vw"
      className="h-auto w-full rounded-[1.5rem] object-cover"
    />
    </div>
  );
}

/** Replaces {rating}, {count}, {source} with figures from Site settings. */
export function fillRating(text: string, site: SiteView) {
  if (!site.rating) return text.includes("{") ? "" : text;
  return text
    .replaceAll("{rating}", String(site.rating.value))
    .replaceAll("{count}", String(site.rating.count))
    .replaceAll("{source}", site.rating.source);
}
