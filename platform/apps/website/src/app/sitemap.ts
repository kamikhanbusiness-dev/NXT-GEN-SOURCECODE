import type { MetadataRoute } from "next";
import { getSite, getSitemap } from "@/lib/cms/queries";

/** Every published, indexable URL from the CMS (pages, services, areas, posts). */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [site, entries] = await Promise.all([getSite(), getSitemap()]);
  return entries.map((e) => ({
    url: `${site.url}${e.path === "/" ? "" : e.path}`,
    lastModified: e.lastModified,
    changeFrequency: e.path === "/" || e.path === "/blog" ? "weekly" : "monthly",
    priority: e.path === "/" ? 1 : e.path.split("/").length === 2 ? 0.8 : 0.6,
  }));
}
