import { Suspense } from "react";
import { notFound } from "next/navigation";
import { getPost, getPosts, getPreviewPost, getSite } from "@/lib/cms/queries";
import { previewTokenFor } from "@/lib/cms/preview";
import { buildMetadata } from "@/lib/cms/metadata";
import { Icon } from "@/components/ui/icon";
import { Container } from "@/components/ui/primitives";
import { Badge } from "@/components/ui/badge";
import { DetailHero, breadcrumbJsonLd } from "@/components/blocks/DetailHero";
import { CtaBlock } from "@/components/blocks/ContentBlocks";
import { RichText } from "@/components/blocks/shared";
import { JsonLd } from "@/components/seo/JsonLd";
import { PageFallback } from "@/components/blocks/PageFallback";
import { CmsImage } from "@/components/ui/cms-image";

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** Published posts are prerendered; new ones render on first visit and are then cached. */
export async function generateStaticParams() {
  const { items } = await getPosts(48);
  // Cache Components needs at least one param to validate the route at build time.
  return items.length ? items.map((p) => ({ slug: p.slug })) : [{ slug: "__none__" }];
}

export async function generateMetadata({ params }: PageProps<"/blog/[slug]">) {
  const { slug } = await params;
  const [site, post] = await Promise.all([getSite(), getPost(slug)]);
  if (!post) notFound(); // real 404 status for crawlers (metadata is blocking for bots)
  return buildMetadata(site, {
    path: `/blog/${slug}`,
    title: post.seo.title || post.title,
    description: post.seo.description || post.excerpt,
    ogImage: post.seo.ogImage || post.coverUrl,
    canonical: post.seo.canonical,
    noindex: post.seo.noindex,
    type: "article",
    publishedTime: post.publishedAt,
    modifiedTime: post.updatedAt,
  });
}

// Route params are request data: read inside <Suspense> so every slug shares one prerendered shell,
// while known slugs (generateStaticParams) are still fully prerendered.
export default function PostPage({ params }: PageProps<"/blog/[slug]">) {
  return (
    <Suspense fallback={<PageFallback />}>
      <PostPageContent params={params} />
    </Suspense>
  );
}

async function PostPageContent({ params }: { params: PageProps<"/blog/[slug]">["params"] }) {
  const { slug } = await params;
  const token = await previewTokenFor("post", slug);
  const [site, post] = await Promise.all([getSite(), token ? getPreviewPost(slug, token) : getPost(slug)]);
  if (!post) notFound();
  const path = `/blog/${slug}`;

  return (
    <>
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            headline: post.title,
            description: post.excerpt,
            mainEntityOfPage: `${site.url}${path}`,
            ...(post.coverUrl ? { image: [post.coverUrl] } : {}),
            ...(post.publishedAt ? { datePublished: post.publishedAt } : {}),
            dateModified: post.updatedAt,
            author: post.authorName ? { "@type": "Person", name: post.authorName } : { "@type": "Organization", name: site.name },
            publisher: { "@id": `${site.url}/#business` },
            ...(post.tags.length ? { keywords: post.tags.join(", ") } : {}),
          },
          breadcrumbJsonLd(site.url, [
            { name: "Home", path: "/" },
            { name: "Advice", path: "/blog" },
            { name: post.title, path },
          ]),
        ]}
      />
      <DetailHero actions={false} crumbs={[{ label: "Home", href: "/" }, { label: "Advice", href: "/blog" }, { label: post.title }]} title={post.title}>
        <p>{post.excerpt}</p>
        <p className="flex flex-wrap items-center gap-x-5 gap-y-2 text-base text-ink/70">
          {post.category && <Badge className="h-7 px-3 text-sm font-bold uppercase">{post.category}</Badge>}
          {post.publishedAt && <time dateTime={post.publishedAt}>{dateFmt.format(new Date(post.publishedAt))}</time>}
          <span className="flex items-center gap-1.5">
            <Icon name="clock" className="size-4" /> {post.readingMinutes} min read
          </span>
          {post.authorName && <span>By {post.authorName}</span>}
        </p>
      </DetailHero>

      <article className="bg-white py-16 sm:py-20">
        <Container className="max-w-3xl">
          {post.coverUrl && (
            <CmsImage
              src={post.coverUrl}
              alt={post.coverAlt}
              width={1536}
              height={864}
              priority
              sizes="(min-width: 768px) 768px, 100vw"
              className="mb-12 h-auto w-full rounded-[1.25rem] object-cover"
            />
          )}
          <RichText html={post.body} className="cms-prose text-lg leading-relaxed text-ink/85" />
          {post.tags.length > 0 && (
            <ul className="mt-12 flex flex-wrap gap-2 border-t border-black/10 pt-6" aria-label="Tags">
              {post.tags.map((t) => (
                <li key={t}>
                  <Badge variant="outline" className="h-7 px-3">
                    {t}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
        </Container>
      </article>

      <CtaBlock
        site={site}
        block={{
          id: "post-cta",
          type: "cta",
          hidden: false,
          title: "Ready To Beat The Heat?",
          text: "Get an instant price online, then book your free, no-obligation survey.",
          ctas: [
            { label: "Get a quote", href: "/get-a-quote", variant: "primary" },
            { label: "{phone}", href: "{phoneHref}", variant: "dark" },
          ],
        }}
      />
    </>
  );
}
