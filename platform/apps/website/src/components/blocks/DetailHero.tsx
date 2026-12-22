import type { ReactNode } from "react";
import { ButtonLink, Container } from "@/components/ui/primitives";

/** Hero for generated detail pages (service, area, post): breadcrumb trail, H1, intro, art. */
export function DetailHero({
  crumbs,
  title,
  children,
  art,
  tone = "light",
  actions = true,
}: {
  crumbs: { label: string; href?: string }[];
  title: ReactNode;
  children?: ReactNode;
  art?: ReactNode;
  tone?: "light" | "ice";
  actions?: boolean;
}) {
  return (
    <section className={`pt-header overflow-hidden pb-16 sm:pb-24 ${tone === "ice" ? "bg-ice" : "bg-[#f7f8fa]"}`}>
      <Container className={art ? "grid items-center gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16" : "max-w-3xl"}>
        <div className="min-w-0 animate-slide-left">
          <nav aria-label="Breadcrumb" className="mb-6 text-base text-ink/70">
            <ol className="flex flex-wrap items-center gap-2">
              {crumbs.map((c, i) => (
                <li key={c.label} className="flex items-center gap-2">
                  {i > 0 && <span aria-hidden="true">/</span>}
                  {c.href ? (
                    <a href={c.href} className="hover:text-navy-900 hover:underline">
                      {c.label}
                    </a>
                  ) : (
                    <span aria-current="page" className="font-medium text-navy-900">
                      {c.label}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
          <h1 className="font-display text-[clamp(2rem,10.5vw,2.5rem)] leading-[1.1] font-extrabold tracking-tight sm:text-6xl [&_em]:text-accent-600 [&_em]:not-italic">
            {title}
          </h1>
          {children && <div className="mt-7 space-y-5 text-lg leading-relaxed text-ink/85 sm:text-xl">{children}</div>}
          {actions && (
            <div className="mt-9 flex flex-col gap-4 sm:flex-row">
              <ButtonLink href="/get-a-quote" size="lg">
                Get a quote
              </ButtonLink>
              <ButtonLink href="/contact" variant="secondary" size="lg">
                Speak to our experts
              </ButtonLink>
            </div>
          )}
        </div>
        {art && <div className="animate-slide-right">{art}</div>}
      </Container>
    </section>
  );
}

export function breadcrumbJsonLd(siteUrl: string, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: `${siteUrl}${it.path === "/" ? "" : it.path}` })),
  };
}
