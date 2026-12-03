import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { notFound } from "next/navigation";
import { quoteEstimatorSchema } from "@nxtgen/landing-page-contract";
import { fallbackPricing, type PricingData } from "@/config/pricing";
import { api, fromCms, isNotFound, snapshot } from "./source";
import { toSiteView } from "./site-view";

/**
 * Website content queries. Each is a Next 16 `'use cache'` function tagged `nxtgen`, so pages are
 * prerendered/ISR and refreshed instantly when the CMS calls /api/revalidate (or within minutes).
 */
function tag(...tags: string[]) {
  cacheLife("minutes");
  cacheTag("nxtgen", ...tags);
}

export async function getSite() {
  "use cache";
  tag("nxtgen:layout");
  const layout = await fromCms("layout", (c) => c.layout(), () => snapshot.layout);
  return toSiteView(layout.settings as never, layout.menus as never, layout.nav);
}

export async function getPage(slug: string) {
  "use cache";
  tag(`nxtgen:page:${slug}`);
  try {
    return await fromCms(`page ${slug}`, (c) => c.page(slug), () => snapshot.pages[slug] ?? null);
  } catch (e) {
    if (isNotFound(e)) return null;
    throw e;
  }
}

export async function getServices() {
  "use cache";
  tag("nxtgen:services");
  return fromCms("services", (c) => c.services(), () => snapshot.services);
}

export async function getService(slug: string) {
  "use cache";
  tag("nxtgen:services");
  try {
    return await fromCms(`service ${slug}`, (c) => c.service(slug), () => snapshot.serviceDetails[slug] ?? null);
  } catch (e) {
    if (isNotFound(e)) return null;
    throw e;
  }
}

export async function getAreas() {
  "use cache";
  tag("nxtgen:areas");
  return (await fromCms("areas", (c) => c.areas(), () => snapshot.areas)).filter((a) => a.kind !== "region");
}

export async function getArea(slug: string) {
  "use cache";
  tag("nxtgen:areas");
  try {
    return await fromCms(`area ${slug}`, (c) => c.area(slug), () => snapshot.areaDetails[slug] ?? null);
  } catch (e) {
    if (isNotFound(e)) return null;
    throw e;
  }
}

export async function getTestimonials() {
  "use cache";
  tag("nxtgen:testimonials");
  return fromCms("testimonials", (c) => c.testimonials(), () => snapshot.testimonials);
}

/** Our work. An API older than the projects endpoint answers 404: treated as "no projects yet". */
export async function getProjects(featuredOnly = false) {
  "use cache";
  tag("nxtgen:projects");
  try {
    return await fromCms(
      "projects",
      (c) => c.projects(featuredOnly),
      () => (snapshot.projects ?? []).filter((p) => !featuredOnly || p.isFeatured),
    );
  } catch (e) {
    if (isNotFound(e)) return [];
    throw e;
  }
}

export async function getProject(slug: string) {
  "use cache";
  tag("nxtgen:projects");
  try {
    return await fromCms(`project ${slug}`, (c) => c.project(slug), () => snapshot.projects?.find((p) => p.slug === slug) ?? null);
  } catch (e) {
    if (isNotFound(e)) return null;
    throw e;
  }
}

export async function getFaqs(category?: string) {
  "use cache";
  tag("nxtgen:faqs");
  const data = await fromCms(
    "faqs",
    (c) => c.faqs(undefined, category),
    () => (category ? snapshot.faqsByCategory[category] : snapshot.faqs) ?? { categories: [] },
  );
  return data.categories.flatMap((c) => c.items.map((i) => ({ q: i.question, a: i.answer })));
}

export async function getStatistics() {
  "use cache";
  tag("nxtgen:statistics");
  return fromCms("statistics", (c) => c.statistics(), () => snapshot.statistics);
}

export async function getPosts(limit = 12) {
  "use cache";
  tag("nxtgen:posts");
  return fromCms("posts", (c) => c.posts(1, limit), () => ({ ...snapshot.posts, items: snapshot.posts.items.slice(0, limit) }));
}

export async function getPost(slug: string) {
  "use cache";
  tag(`nxtgen:post:${slug}`);
  try {
    return await fromCms(`post ${slug}`, (c) => c.post(slug), () => snapshot.postDetails[slug] ?? null);
  } catch (e) {
    if (isNotFound(e)) return null;
    throw e;
  }
}

export async function getSitemap() {
  "use cache";
  tag("nxtgen:sitemap");
  return fromCms("sitemap", (c) => c.sitemap(), () => snapshot.sitemap);
}

/**
 * Quote estimator pricing (admin portal → Website → Quote estimator). Validated against the shared schema:
 * if the API answer or the snapshot is unusable, the built-in pricing in src/config/pricing.ts is used.
 */
export async function getQuotePricing(): Promise<PricingData> {
  "use cache";
  tag("nxtgen:quote-estimator");
  const fallback = () => snapshot.quoteEstimator ?? fallbackPricing;
  let data: unknown;
  try {
    data = await fromCms("quote estimator", (c) => c.quoteEstimator(), fallback);
  } catch (e) {
    if (!isNotFound(e)) throw e;
    data = fallback(); // an API older than the estimator endpoint
  }
  const parsed = quoteEstimatorSchema.safeParse(data);
  if (parsed.success) return parsed.data;
  console.warn(`[cms] quote estimator: invalid data, using built-in pricing (${parsed.error.issues[0]?.message})`);
  return fallbackPricing;
}

export async function getRedirects() {
  "use cache";
  tag("nxtgen:redirects");
  return fromCms("redirects", (c) => c.redirects(), () => []);
}

// ---------------------------------------------------------------- draft previews (never cached)

export async function getPreviewPage(slug: string, token: string) {
  try {
    return await api().previewPage(slug, token);
  } catch (e) {
    if (isNotFound(e)) notFound();
    throw e;
  }
}

export async function getPreviewPost(slug: string, token: string) {
  try {
    return await api().previewPost(slug, token);
  } catch (e) {
    if (isNotFound(e)) notFound();
    throw e;
  }
}
