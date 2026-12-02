import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { parsePageForRender } from "@nxtgen/landing-page-contract";
import { getPage, getPreviewPage, getSite } from "@/lib/cms/queries";
import { previewTokenFor } from "@/lib/cms/preview";
import { buildMetadata } from "@/lib/cms/metadata";
import { JsonLd } from "@/components/seo/JsonLd";
import { BlockRenderer } from "./BlockRenderer";

/** Published page, or the draft when the visitor opened a signed preview link for this page. */
async function loadPage(slug: string) {
  const token = await previewTokenFor("page", slug);
  return token ? getPreviewPage(slug, token) : getPage(slug);
}

export async function pageMetadata(slug: string): Promise<Metadata> {
  const [site, page] = await Promise.all([getSite(), getPage(slug)]);
  // Throwing here (not just in the page) gives crawlers, which get blocking metadata, a real 404 status.
  if (!page) notFound();
  const { doc } = parsePageForRender(page);
  return buildMetadata(site, {
    path: page.path,
    title: doc?.seo.title || page.title,
    description: doc?.seo.description,
    ogImage: doc?.seo.ogImage,
    canonical: doc?.seo.canonical,
    noindex: doc?.seo.noindex,
  });
}

/** A page built from CMS blocks. `before`/`after` let a route add fixed UI (e.g. the quote wizard). */
export async function CmsPage({ slug, before, after }: { slug: string; before?: React.ReactNode; after?: React.ReactNode }) {
  const [site, page] = await Promise.all([getSite(), loadPage(slug)]);
  if (!page) notFound();
  const { doc, skipped } = parsePageForRender(page);
  if (skipped.length) console.warn(`[cms] page ${slug}: skipped ${skipped.length} invalid block(s)`, skipped);

  const crumbs =
    page.path === "/"
      ? null
      : {
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: site.url },
            { "@type": "ListItem", position: 2, name: page.title, item: `${site.url}${page.path}` },
          ],
        };

  return (
    <>
      {crumbs && <JsonLd data={crumbs} />}
      {before}
      <BlockRenderer blocks={doc?.blocks ?? []} site={site} />
      {after}
    </>
  );
}
