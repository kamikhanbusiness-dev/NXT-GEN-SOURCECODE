import type { MetadataRoute } from "next";
import { getSite } from "@/lib/cms/queries";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const site = await getSite();
  // Non-production deployments (previews, staging) must never be indexed.
  const indexable = process.env.NXTGEN_ALLOW_INDEXING !== "false" && process.env.VERCEL_ENV !== "preview";
  return {
    rules: indexable ? [{ userAgent: "*", allow: "/", disallow: ["/api/"] }] : [{ userAgent: "*", disallow: "/" }],
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
