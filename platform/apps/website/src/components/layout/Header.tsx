"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useRef, useState, type ReactNode } from "react";
import type { MenuItem } from "@nxtgen/landing-page-contract";
import type { NavArea, NavService, SiteView } from "@/lib/cms/site-view";
import { useSite } from "@/components/site/SiteProvider";
import { Icon, isIconName, type IconName } from "@/components/ui/icon";
import { Logo } from "@/components/ui/logo";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

/** Mega-menu key: the label of a header item that opens a panel (auto services/areas list, or its own children). */
type MegaKey = string;
const hasPanel = (item: MenuItem) => !!item.auto || (item.children?.length ?? 0) > 0;
const shortServiceName = (name: string) => name.replace("Air Conditioning ", "").replace(" Air Conditioning", "");

/**
 * Header driven by Website → Menus (header + topbar) and the live services/areas lists.
 * The current path is URL data, so it is read inside <Suspense>; the fallback is the same header
 * without an active item, so prerendered shells (e.g. /services/[slug]) still contain the full nav.
 */
export function Header() {
  return (
    <Suspense fallback={<HeaderView pathname="" />}>
      <HeaderWithPath />
    </Suspense>
  );
}

function HeaderWithPath() {
  return <HeaderView pathname={usePathname()} />;
}

function HeaderView({ pathname }: { pathname: string }) {
  const site = useSite();
  const navItems = site.menus.header ?? [];
  const topLinks = site.menus.topbar ?? [];
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mega, setMega] = useState<MegaKey | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const closeTimer = useRef<ReturnType<typeof setTimeout>>(undefined);

  // Close menus after navigation (adjusting state during render, not in an effect).
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setMobileOpen(false);
    setMega(null);
  }

  // Slide the header away while scrolling down so it never covers content,
  // and bring it back as soon as the user scrolls up.
  useEffect(() => {
    let lastY = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      if (Math.abs(y - lastY) < 6) return; // ignore tiny jitters
      setHidden(y > lastY && y > 160);
      lastY = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMega(null);
        setMobileOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen]);

  // Small delay on close so the pointer can travel from the tab into the panel.
  const openMega = (k: MegaKey) => {
    clearTimeout(closeTimer.current);
    setMega(k);
  };
  const scheduleClose = () => {
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(() => setMega(null), 160);
  };

  const isActive = (href: string) => !href.includes("#") && pathname === href;
  // Mobile: header items without in-page anchors, then quick links not already listed (the quote CTA has its own button).
  const mobileItems = [
    ...navItems.filter((i) => !i.href.includes("#") || hasPanel(i)),
    ...topLinks.filter((t) => !t.href.includes("#") && t.href !== "/get-a-quote" && !navItems.some((n) => n.href === t.href)),
  ];
  const concealed = hidden && !mobileOpen && !mega;

  return (
    <header
      className={`fixed inset-x-0 top-0 z-40 transition-transform duration-300 ease-out ${concealed ? "-translate-y-[130%]" : ""}`}
      onMouseLeave={scheduleClose}
      onFocusCapture={() => setHidden(false)}
    >
      <div className="mx-auto max-w-[1440px] px-2 sm:px-4 lg:px-6">
        {/* Red quick-links tab */}
        {topLinks.length > 0 && <div className={`hidden justify-end overflow-hidden transition-all duration-300 lg:flex ${scrolled ? "max-h-0 opacity-0" : "max-h-12 opacity-100"}`}>
          <nav aria-label="Quick links" className="rounded-b-xl bg-accent-600 px-5 py-1 text-white shadow-soft">
            <ul className="flex items-center divide-x divide-white/40 text-sm font-semibold">
              {topLinks.map((l) => (
                <li key={`${l.label}-${l.href}`} className="px-4 first:pl-0 last:pr-0">
                  <Link href={l.href} className="flex items-center gap-1.5 hover:text-white/80">
                    {isIconName(l.icon) && <Icon name={l.icon} className="size-4 fill-current" />}
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        </div>}

        {/* Logo pill overlapping the navy bar */}
        <div className={`relative transition-[margin] duration-300 ${scrolled ? "mt-2" : "mt-2 lg:mt-3"}`}>
          <Link
            href="/"
            aria-label={`${site.name} — home`}
            className="absolute top-1/2 left-0 z-20 flex h-16 -translate-y-1/2 items-center rounded-full bg-white px-5 shadow-[0_10px_30px_-8px_rgba(7,11,24,0.35)] transition-transform hover:scale-[1.02] lg:h-[88px] lg:px-9"
          >
            <Logo />
          </Link>

          <div className={`flex h-[60px] items-center justify-end rounded-full pr-2 pl-[214px] shadow-[0_10px_30px_-10px_rgba(7,11,24,0.5)] ring-1 transition-[background-color,box-shadow] duration-300 ${scrolled ? "bg-navy-900/80 ring-white/10 backdrop-blur-xl backdrop-saturate-150" : "bg-navy-900 ring-transparent"} lg:h-[72px] lg:justify-between lg:pr-6 lg:pl-[270px] xl:pr-8 xl:pl-[290px]`}>
            <nav aria-label="Main" className="hidden lg:block">
              <ul className="flex items-center">
                <li onMouseEnter={scheduleClose}>
                  <Link
                    href="/"
                    aria-label="Home"
                    aria-current={pathname === "/" ? "page" : undefined}
                    className="grid size-11 place-items-center text-white transition-colors hover:text-brand-400 aria-[current=page]:text-brand-400"
                  >
                    <svg viewBox="0 0 24 24" className="size-5" fill="currentColor" aria-hidden="true">
                      <path d="M12 3 2 11h3v9h5v-6h4v6h5v-9h3L12 3Z" />
                    </svg>
                  </Link>
                </li>
                {navItems.map((item, idx) => {
                  const key = `${idx}-${item.label}`;
                  return (
                  <li key={key} className={item.hideOnNarrow ? "hidden xl:block" : ""} onMouseEnter={() => (hasPanel(item) ? openMega(key) : scheduleClose())}>
                    {hasPanel(item) ? (
                      <button
                        type="button"
                        aria-expanded={mega === key}
                        aria-controls={`mega-${idx}`}
                        onClick={() => setMega((m) => (m === key ? null : key))}
                        className={`flex h-[72px] items-center gap-1 px-2.5 text-[0.95rem] font-medium whitespace-nowrap transition-colors xl:px-4 xl:text-[0.98rem] ${
                          mega === key ? "bg-navy-950 text-brand-400" : pathname === item.href ? "text-brand-400" : "text-white hover:text-brand-400"
                        }`}
                      >
                        {item.label}
                        <Icon name="chevronDown" className={`size-4 transition-transform duration-300 ${mega === key ? "rotate-180" : ""}`} />
                      </button>
                    ) : (
                      <Link
                        href={item.href}
                        aria-current={isActive(item.href) ? "page" : undefined}
                        className="flex h-[72px] items-center px-2.5 text-[0.95rem] font-medium whitespace-nowrap text-white transition-colors hover:text-brand-400 aria-[current=page]:text-brand-400 xl:px-4 xl:text-[0.98rem]"
                      >
                        {item.label}
                      </Link>
                    )}
                  </li>
                  );
                })}
              </ul>
            </nav>

            <a href={site.phoneHref} aria-label={`Call us today on ${site.phone}`} className="group hidden items-center gap-3 text-white lg:flex" onMouseEnter={scheduleClose}>
              <Icon name="phone" className="size-8 text-brand-400 transition-transform group-hover:rotate-12" strokeWidth={1.5} />
              {/* The number from laptop width (1280), the label only once there is room for it (1440). */}
              <span className="hidden leading-tight whitespace-nowrap xl:block">
                <span className="hidden text-sm font-medium min-[1440px]:block">Call Us Today</span>
                <span className="block text-lg font-bold tracking-wide min-[1440px]:text-xl">{site.phone}</span>
              </span>
            </a>

            <div className="flex items-center gap-1 lg:hidden">
              <a href={site.phoneHref} aria-label={`Call ${site.phone}`} className="grid size-11 place-items-center rounded-full text-brand-400">
                <Icon name="phone" className="size-6" />
              </a>
              <button
                type="button"
                className="grid size-11 place-items-center rounded-full text-white"
                aria-expanded={mobileOpen}
                aria-controls="mobile-menu"
                aria-label={mobileOpen ? "Close menu" : "Open menu"}
                onClick={() => setMobileOpen((o) => !o)}
              >
                <Icon name={mobileOpen ? "x" : "menu"} className="size-7" />
              </button>
            </div>
          </div>

          {/* Desktop mega menus: always in the HTML (hidden with CSS until opened), so crawlers and
              no-JS visitors still find every service and town page through the main navigation. */}
          {navItems.map((item, idx) => {
            if (!hasPanel(item)) return null;
            const key = `${idx}-${item.label}`;
            return (
              <div
                key={key}
                id={`mega-${idx}`}
                onMouseEnter={() => openMega(key)}
                className={`absolute inset-x-0 top-full mt-2 hidden animate-[fade-up_0.3s_ease_both] overflow-hidden rounded-3xl bg-navy-950 p-10 text-white shadow-2xl ${
                  mega === key ? "lg:block" : ""
                }`}
              >
                {item.auto === "services" ? (
                  <AirConMega item={item} services={site.nav.services} promos={site.content.servicesMenu.promos} phoneHref={site.phoneHref} />
                ) : item.auto === "areas" ? (
                  <AreasMega item={item} areas={site.nav.areas} facts={site.content.areasMenu.facts} />
                ) : (
                  <LinksMega item={item} />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Mobile menu */}
      <div id="mobile-menu" hidden={!mobileOpen} className="fixed inset-x-0 top-[76px] bottom-0 overflow-y-auto bg-navy-950 px-5 pt-4 pb-32 text-white lg:hidden">
        <nav aria-label="Mobile">
          <ul className="divide-y divide-white/10">
            <MobileLink href="/">Home</MobileLink>
            {mobileItems.map((item, idx) => {
              const links =
                item.auto === "services"
                  ? site.nav.services.map((s) => ({ label: s.name, href: `/services/${s.slug}` }))
                  : item.auto === "areas"
                    ? site.nav.areas.map((a) => ({ label: a.name, href: `/areas/${a.slug}` }))
                    : (item.children ?? []);
              return links.length ? (
                <MobileGroup key={idx} title={item.label}>
                  <MobileLink href={item.href} small>
                    All {item.label.toLowerCase()}
                  </MobileLink>
                  {links.map((l) => (
                    <MobileLink key={l.href} href={l.href} small>
                      {l.label}
                    </MobileLink>
                  ))}
                </MobileGroup>
              ) : (
                <MobileLink key={idx} href={item.href}>
                  {item.label}
                </MobileLink>
              );
            })}
          </ul>
        </nav>
        <div className="mt-8 grid gap-3">
          <Link href="/get-a-quote" className="flex min-h-14 flex-col items-center justify-center rounded-full bg-accent-600 text-lg font-bold">
            <span className="flex items-center gap-2">
              Get my price <Icon name="arrowRight" className="size-5" />
            </span>
            <span className="text-xs font-medium normal-case text-white/80">Instant online estimate · 2 minutes</span>
          </Link>
          <a href={site.phoneHref} className="flex min-h-14 items-center justify-center gap-2 rounded-full border-2 border-white/25 text-lg font-bold hover:bg-white/10">
            <Icon name="phone" className="size-5" /> {site.phone}
          </a>
        </div>
      </div>
    </header>
  );
}

function MegaTitle({ children }: { children: ReactNode }) {
  return (
    <p className="relative mb-4 inline-block pr-16 font-display text-3xl font-bold">
      {children}
      <span className="absolute right-0 -bottom-2 h-0.5 w-40 rounded-full bg-brand-400" />
    </p>
  );
}

function AirConMega({ item, services, promos, phoneHref }: { item: MenuItem; services: NavService[]; promos: SiteView["content"]["servicesMenu"]["promos"]; phoneHref: string }) {
  return (
    <div className="grid grid-cols-[1fr_1.6fr] gap-10">
      <div>
        <MegaTitle>{item.label === "Air Con" ? "Air con services" : item.label}</MegaTitle>
        <ul className="mt-4">
          {services.map((s, i) => (
            <li key={s.slug} className="animate-[fade-up_0.4s_ease_both] border-b border-white/15" style={{ animationDelay: `${i * 40}ms` }}>
              <Link href={`/services/${s.slug}`} className="group flex items-center justify-between py-3.5 text-lg font-medium hover:text-brand-400">
                {shortServiceName(s.name)}
                <Icon name="arrowRight" className="size-5 -translate-x-2 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="grid grid-cols-2 gap-5">
        {promos.map((p, i) => (
          <MegaCard key={`${p.title}-${i}`} title={p.title} cta={p.cta} href={p.href === "{phoneHref}" ? phoneHref : p.href} wide={i === 0} />
        ))}
      </div>
    </div>
  );
}

function AreasMega({ item, areas, facts }: { item: MenuItem; areas: NavArea[]; facts: SiteView["content"]["areasMenu"]["facts"] }) {
  return (
    <div className="grid grid-cols-[1fr_1.6fr] gap-10">
      <div>
        <MegaTitle>{item.label === "Service Areas" ? "Areas we cover" : item.label}</MegaTitle>
        <ul className="mt-4 grid grid-cols-2 gap-x-8">
          {areas.map((a, i) => (
            <li key={a.slug} className="animate-[fade-up_0.4s_ease_both] border-b border-white/15" style={{ animationDelay: `${i * 35}ms` }}>
              <Link href={`/areas/${a.slug}`} className="block py-3 text-base font-medium hover:text-brand-400">
                {a.name}
              </Link>
            </li>
          ))}
        </ul>
      </div>
      <div className="grid grid-cols-3 gap-5">
        {facts.map((c) => (
          <div key={c.small} className="flex flex-col items-center justify-center rounded-2xl bg-white p-6 text-center text-navy-900">
            <span className="grid size-16 place-items-center rounded-full bg-gradient-to-b from-accent-600 to-brand-400 text-white">
              <Icon name={c.icon as IconName} className="size-8" />
            </span>
            <p className="mt-4 font-display text-4xl font-extrabold">{c.big}</p>
            <p className="font-semibold text-brand-600">{c.small}</p>
            <p className="mt-2 text-sm text-ink/70">{c.text}</p>
          </div>
        ))}
        <Link href={item.href} className="col-span-3 flex items-center justify-center gap-2 rounded-full bg-accent-600 py-3.5 font-bold hover:bg-accent-700">
          View all areas <Icon name="arrowRight" className="size-5" />
        </Link>
      </div>
    </div>
  );
}

/** Panel for a custom menu item with child links. */
function LinksMega({ item }: { item: MenuItem }) {
  return (
    <div>
      <MegaTitle>{item.label}</MegaTitle>
      <ul className="mt-4 grid grid-cols-3 gap-x-8">
        {(item.children ?? []).map((c, i) => (
          <li key={`${c.href}-${i}`} className="animate-[fade-up_0.4s_ease_both] border-b border-white/15" style={{ animationDelay: `${i * 35}ms` }}>
            <Link href={c.href} className="group flex items-center justify-between py-3.5 text-lg font-medium hover:text-brand-400">
              {c.label}
              <Icon name="arrowRight" className="size-5 -translate-x-2 opacity-0 transition-all group-hover:translate-x-0 group-hover:opacity-100" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

function MegaCard({ title, cta, href, wide }: { title: string; cta: string; href: string; wide?: boolean }) {
  return (
    <div className={`flex flex-col justify-between rounded-2xl border-4 border-brand-400 bg-white p-7 text-navy-900 ${wide ? "col-span-2" : ""}`}>
      <p className="font-display text-2xl font-bold">{title}</p>
      <Link
        href={href}
        className="mt-5 inline-flex w-fit items-center rounded-full bg-accent-600 px-8 py-3 font-bold text-white transition-transform hover:-translate-y-0.5 hover:bg-accent-700"
      >
        {cta}
      </Link>
    </div>
  );
}

function MobileLink({ href, children, small }: { href: string; children: ReactNode; small?: boolean }) {
  return (
    <li>
      <Link href={href} className={`flex items-center justify-between font-medium ${small ? "min-h-11 pl-4 text-sm text-white/80" : "min-h-14 text-lg"}`}>
        {children}
        {!small && <Icon name="arrowRight" className="size-5 text-white/40" />}
      </Link>
    </li>
  );
}

function MobileGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <li>
      <Accordion type="single" collapsible>
        <AccordionItem value={title} className="border-0">
          <AccordionTrigger className="min-h-14 items-center py-0 text-lg font-medium text-white hover:no-underline **:data-[slot=accordion-trigger-icon]:size-5 **:data-[slot=accordion-trigger-icon]:text-white/60">
            {title}
          </AccordionTrigger>
          <AccordionContent className="pb-3">
            <ul>{children}</ul>
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </li>
  );
}

/** Thumb-friendly call / quote bar fixed to the bottom of small screens. */
export function MobileCtaBar() {
  return (
    <Suspense fallback={<MobileCtaBarView pathname="" />}>
      <MobileCtaBarWithPath />
    </Suspense>
  );
}

function MobileCtaBarWithPath() {
  return <MobileCtaBarView pathname={usePathname()} />;
}

function MobileCtaBarView({ pathname }: { pathname: string }) {
  const site = useSite();
  if (pathname === "/get-a-quote") return null; // the wizard has its own sticky price bar
  return (
    <div className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-[2fr_3fr] gap-2 border-t border-black/5 bg-white/90 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur sm:hidden">
      <a href={site.phoneHref} className="flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-brand-600 font-semibold text-brand-700 active:bg-brand-50">
        <Icon name="phone" className="size-5" /> Call us
      </a>
      <Link
        href="/get-a-quote"
        className="group flex min-h-12 items-center justify-center gap-2 rounded-full bg-accent-600 font-bold text-white shadow-cta active:bg-accent-700"
      >
        Get my price <Icon name="arrowRight" className="size-5 transition-transform group-active:translate-x-0.5" />
      </Link>
    </div>
  );
}
