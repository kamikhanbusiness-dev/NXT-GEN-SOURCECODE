import type { ReactNode } from "react";
import { ButtonLink, Container } from "@/components/ui/primitives";
import { GridPattern } from "@/components/magicui/grid-pattern";

/** Hero for generated detail pages (service, area, post): breadcrumb trail, H1, intro, art. */
export function DetailHero({
  crumbs,
  title,
  children,
  art,
  tone = "light",
  actions = true,
  primary = { label: "Get a quote", href: "/get-a-quote" },
  secondary = { label: "Speak to our experts", href: "/contact" },
}: {
  crumbs: { label: string; href?: string }[];
  title: ReactNode;
  children?: ReactNode;
  art?: ReactNode;
  tone?: "light" | "ice";
  actions?: boolean;
  primary?: { label: string; href: string };
  secondary?: { label: string; href: string };
}) {
  return (
    <section className={`pt-header relative isolate overflow-hidden pb-16 sm:pb-24 ${tone === "ice" ? "bg-ice" : "bg-ice"}`}>
        <GridPattern width={56} height={56} className="-z-10 stroke-navy-900/[0.05] [mask-image:radial-gradient(ellipse_60%_70%_at_30%_30%,#000_20%,transparent_100%)]" />
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 left-[10%] -z-10 h-80 w-[min(48rem,110vw)] rounded-full bg-(--vibe-glow) opacity-[0.16] blur-3xl" />
      <Container className={art ? "grid items-center gap-12 lg:grid-cols-[1.15fr_1fr] lg:gap-16" : "max-w-3xl"}>
        <div className="min-w-0 animate-text-in">
          <nav aria-label="Breadcrumb" className="mb-6 text-sm text-ink/70">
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
          <h1 className="font-display text-[clamp(2rem,10.5vw,2.5rem)] leading-[1.05] font-extrabold tracking-[-0.035em] text-balance text-navy-900 sm:text-6xl [&_em]:text-accent-600 [&_em]:not-italic">
            {title}
          </h1>
          {children && <div className="mt-6 space-y-5 text-lg leading-relaxed text-ink/75 sm:text-xl">{children}</div>}
          {actions && (
            <div className="mt-9 flex flex-col gap-4 sm:flex-row">
              <ButtonLink href={primary.href} size="lg">
                {primary.label}
              </ButtonLink>
              <ButtonLink href={secondary.href} variant="secondary" size="lg">
                {secondary.label}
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
