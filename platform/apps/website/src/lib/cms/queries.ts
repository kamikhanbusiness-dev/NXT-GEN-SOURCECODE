import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { notFound } from "next/navigation";
import type { PublishedForm } from "@nxtgen/landing-page-contract";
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
 * The quotation form the owner builds in the admin portal (Form designer, key "quote"). Publishing a new
 * version refreshes the site through the content revision. null when it isn't published or the API is down
 * (the page then asks visitors to call).
 */
export async function getQuoteForm(): Promise<PublishedForm | null> {
  "use cache";
  tag("nxtgen:forms");
  try {
    return (await fromCms("quote form", (c) => c.form("quote"), () => snapshot.quoteForm ?? null)) as PublishedForm | null;
  } catch (e) {
    if (isNotFound(e)) return null;
    throw e;
  }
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
