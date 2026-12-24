import type { MetadataRoute } from "next";
import { getSite, getSitemap } from "@/lib/cms/queries";

/**
 * Every published, indexable URL from the CMS (pages, services, areas, posts). URL and lastmod only: Google ignores
 * priority and changefreq, and an accurate lastmod is the one hint it uses.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [site, entries] = await Promise.all([getSite(), getSitemap()]);
  // Code-built pages the CMS sitemap doesn't know about.
  const built = ["/air-conditioning-cost"].filter((path) => !entries.some((e) => e.path === path));
  return [
    ...entries.map((e) => ({ url: `${site.url}${e.path === "/" ? "" : e.path}`, lastModified: e.lastModified })),
    ...built.map((path) => ({ url: `${site.url}${path}` })),
  ];
}
