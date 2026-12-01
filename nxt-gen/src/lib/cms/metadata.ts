import "server-only";
import type { Metadata } from "next";
import type { SiteView } from "./site-view";

/** Applies the Site settings title template ("%s | Business"), unless the title already names the business. */
export function fullTitle(title: string, site: SiteView) {
  if (!title) return site.titleTemplate.replace("%s", site.tagline || site.name).replace(/^\s*\|\s*/, "");
  return title.includes(site.name) ? title : site.titleTemplate.replace("%s", title);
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
  const images = input.ogImage || site.defaultOgImage ? [{ url: (input.ogImage || site.defaultOgImage)! }] : undefined;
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
      ...(images ? { images } : {}),
      ...(input.type === "article"
        ? { publishedTime: input.publishedTime ?? undefined, modifiedTime: input.modifiedTime ?? undefined }
        : {}),
    },
    twitter: { card: "summary_large_image", title, description, ...(images ? { images: images.map((i) => i.url) } : {}) },
    robots: input.noindex ? { index: false, follow: true } : { index: true, follow: true, "max-image-preview": "large" },
  };
}
