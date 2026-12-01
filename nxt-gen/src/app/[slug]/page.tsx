import { Suspense } from "react";
import { CmsPage, pageMetadata } from "@/components/blocks/CmsPage";
import { getSitemap } from "@/lib/cms/queries";
import { PageFallback } from "@/components/blocks/PageFallback";

/** Pages the business creates in Website → Pages (e.g. /air-source-heat-pumps, /privacy-policy). */
const BUILT_IN = new Set(["services", "areas", "about", "contact", "blog", "get-a-quote"]);

export async function generateStaticParams() {
  const slugs = (await getSitemap())
    .map((e) => e.path.slice(1))
    .filter((s) => /^[a-z0-9-]+$/.test(s) && !BUILT_IN.has(s));
  // Cache Components needs at least one param to validate the route at build time.
  return slugs.length ? slugs.map((slug) => ({ slug })) : [{ slug: "__none__" }];
}

export async function generateMetadata({ params }: PageProps<"/[slug]">) {
  return pageMetadata((await params).slug);
}

// Route params are request data: read inside <Suspense> (see services/[slug]).
export default function CustomPage({ params }: PageProps<"/[slug]">) {
  return (
    <Suspense fallback={<PageFallback />}>
      <CustomPageContent params={params} />
    </Suspense>
  );
}

async function CustomPageContent({ params }: { params: PageProps<"/[slug]">["params"] }) {
  return <CmsPage slug={(await params).slug} />;
}
