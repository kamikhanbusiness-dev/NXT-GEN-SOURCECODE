import "server-only";
import type { Metadata } from "next";
import type { SiteView } from "./site-view";

/** Google shows about this many characters of a title; past it the end (our brand suffix) is cut off anyway. */
const TITLE_MAX = 60;

/**
 * Applies the Site settings title template ("%s | Business"), unless the title already names the business, or the
 * suffix would push it past TITLE_MAX (long case-study titles): then the page's own words matter more.
 */
export function fullTitle(title: string, site: SiteView) {
  if (!title) return site.titleTemplate.replace("%s", site.tagline || site.name).replace(/^\s*\|\s*/, "");
  if (title.includes(site.name)) return title;
  const branded = site.titleTemplate.replace("%s", title);
  return branded.length > TITLE_MAX && title.length >= 30 ? title : branded;
}

/** Metadata shared by every CMS-rendered URL: title, description, canonical, Open Graph, Twitter, robots. */
export function buildMetadata(
  site: SiteView,
  input: {
    path: string;
    title: string;
    description?: string | null;
    ogImage?: string | null;
    canonical?: string | null;
    noindex?: boolean;
    type?: "website" | "article";
    publishedTime?: string | null;
    modifiedTime?: string | null;
  },
): Metadata {
  const title = fullTitle(input.title, site);
  const description = input.description || site.description;
  const canonical = input.canonical || `${site.url}${input.path === "/" ? "" : input.path}` || site.url;
  // Fallback: the generated share card (app/opengraph-image.tsx). Setting openGraph here replaces the inherited one,
  // so without this most pages shipped no og:image at all.
  const images = [
    input.ogImage || site.defaultOgImage
      ? { url: (input.ogImage || site.defaultOgImage)! }
      : { url: `${site.url}/opengraph-image`, width: 1200, height: 630, alt: site.name },
  ];
  return {
    title: { absolute: title },
    description,
    alternates: { canonical },
    openGraph: {
      type: input.type ?? "website",
      locale: "en_GB",
      siteName: site.name,
      url: canonical,
      title,
      description,
      images,
      ...(input.type === "article"
        ? { publishedTime: input.publishedTime ?? undefined, modifiedTime: input.modifiedTime ?? undefined }
        : {}),
    },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
    robots: input.noindex ? { index: false, follow: true } : { index: true, follow: true, "max-image-preview": "large" },
  };
}
