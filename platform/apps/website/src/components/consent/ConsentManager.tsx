"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { captureFirstTouch, persistFirstTouch } from "@/lib/attribution";
import { track } from "@/lib/analytics";
import { Icon } from "@/components/ui/icon";
import { cn } from "@/lib/utils";
import { onConsentChange, onConsentOpen, readConsentRaw, saveConsent, subscribeConsent } from "@/lib/consent";

/** Deletes Google Analytics cookies (_ga, _ga_*) on this host and its parent domain when consent is withdrawn. */
function clearAnalyticsCookies() {
  const names = document.cookie.split(";").map((c) => c.split("=")[0].trim()).filter((n) => n === "_ga" || n.startsWith("_ga_"));
  const parts = window.location.hostname.split(".");
  const domains = ["", ...parts.map((_, i) => "." + parts.slice(i).join(".")).filter((d) => d.split(".").length > 2)];
  for (const n of names) for (const d of domains) document.cookie = `${n}=; Max-Age=0; path=/${d ? `; domain=${d}` : ""}`;
}

const safeParse = (raw: string) => {
  try {
    const c = JSON.parse(raw) as { analytics?: unknown; v?: unknown };
    return c.v === 1 && typeof c.analytics === "boolean" ? { analytics: c.analytics } : null;
  } catch {
    return null;
  }
};

/**
 * First-touch attribution (always, memory only), the cookie banner and Google Analytics.
 * GA4 loads only after the visitor accepts ("basic" consent mode: no requests to Google before that).
 * Without a measurement ID in Site settings there is nothing optional to ask about, so no banner.
 */
export function ConsentManager({ measurementId }: { measurementId?: string | null }) {
  // The stored choice; "ssr" while prerendering, so the banner never flashes in server HTML.
  // The card is in the server HTML (so it paints with the page instead of after hydration, which made it the
  // slowest-painting element on mobile). CONSENT_HIDE_SCRIPT in the layout hides it before first paint for
  // visitors who have already chosen; once React runs it becomes a real modal, or goes away.
  const raw = useSyncExternalStore(subscribeConsent, readConsentRaw, () => "ssr");
  const prerendered = raw === "ssr";
  const choice = raw && !prerendered ? safeParse(raw) : null;
  const decided = prerendered ? false : choice !== null;
  const analytics = choice?.analytics === true;
  const [open, setOpen] = useState(false);

  useEffect(() => {
    captureFirstTouch();
    const offChange = onConsentChange((c) => {
      setOpen(false);
      if (c.analytics) persistFirstTouch();
      else {
        const w = window as unknown as Record<string, unknown> & { gtag?: (...a: unknown[]) => void };
        if (measurementId) w[`ga-disable-${measurementId}`] = true;
        w.gtag?.("consent", "update", { analytics_storage: "denied" });
        clearAnalyticsCookies();
        try {
          window.sessionStorage.removeItem("nxtgen_first_touch");
        } catch {
          // storage blocked
        }
      }
    });
    const offOpen = onConsentOpen(() => setOpen(true));
    return () => {
      offChange();
      offOpen();
    };
  }, [measurementId]);

  // Calls, emails and WhatsApp taps are key enquiry actions (tracked only once GA is loaded).
  useEffect(() => {
    if (!analytics || !measurementId) return;
    const onClick = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.("a[href]");
      const href = a?.getAttribute("href") ?? "";
      const page = window.location.pathname;
      if (href.startsWith("tel:")) track("phone_click", { page });
      else if (href.startsWith("mailto:")) track("email_click", { page });
      else if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) track("whatsapp_click", { page });
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [analytics, measurementId]);

  // The choice is asked in a modal <dialog>: the page behind is inert and focus stays in the card until the visitor
  // picks Accept or Reject (equal weight, so it stays a free choice). Escape is ignored; there is no close button.
  const showBanner = !!measurementId && (!decided || open);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = dialogRef.current;
    if (!showBanner || prerendered || !d) return;
    // The prerendered card is a non-modal open <dialog>: swap it for the modal one in the same task (no flash).
    if (d.open && !d.matches(":modal")) d.close();
    if (!d.open) d.showModal();
    const root = document.documentElement;
    const prev = root.style.overflow;
    root.style.overflow = "hidden";
    const block = (e: Event) => e.preventDefault();
    // Chrome lets a second Escape close the dialog anyway (cancel can only be blocked once without a user
    // gesture). No choice made yet, so put it straight back.
    let active = true;
    const reopen = () => {
      if (active && d.isConnected && !d.open) d.showModal();
    };
    d.addEventListener("cancel", block);
    d.addEventListener("close", reopen);
    return () => {
      active = false;
      d.removeEventListener("cancel", block);
      d.removeEventListener("close", reopen);
      root.style.overflow = prev;
    };
  }, [showBanner, prerendered]);

  if (!measurementId) return null;

  return (
    <>
      {analytics && (
        <>
          <Script src={`https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(measurementId)}`} strategy="afterInteractive" />
          <Script id="ga4" strategy="afterInteractive">
            {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)}window.gtag=gtag;` +
              `window[${JSON.stringify(`ga-disable-${measurementId}`)}]=false;` +
              `gtag('consent','default',{analytics_storage:'granted',ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied'});` +
              `gtag('js',new Date());gtag('config',${JSON.stringify(measurementId)});`}
          </Script>
        </>
      )}

      {showBanner && prerendered && (
        <div aria-hidden="true" className="consent-ssr fixed inset-0 z-[90] bg-navy-950/45 backdrop-blur-[3px]" />
      )}
      {showBanner && (
        <dialog
          ref={dialogRef}
          open={prerendered || undefined}
          aria-labelledby="consent-title"
          aria-describedby="consent-text"
          className={cn(
            "m-auto w-[calc(100%-2rem)] max-w-[26rem] overflow-hidden rounded-2xl bg-white p-0 text-left shadow-[0_32px_80px_-24px_rgb(10_14_30/0.55)] ring-1 ring-navy-900/10 backdrop:bg-navy-950/45 backdrop:backdrop-blur-[3px]",
            // No fade on the prerendered card: an opacity-0 start would hold back its first paint (LCP).
            prerendered ? "consent-ssr fixed inset-0 z-[91]" : "duration-300 ease-out animate-in fade-in-0 zoom-in-95",
          )}
        >
          <div className="px-6 pt-7 pb-6 sm:px-7">
            <span className="mx-auto grid size-11 place-items-center rounded-xl bg-navy-900 text-white shadow-xs" aria-hidden="true">
              <Icon name="cookie" className="size-6" strokeWidth={2} />
            </span>
            <h2 id="consent-title" tabIndex={-1} autoFocus className="mt-4 text-center font-display outline-none text-xl font-bold tracking-tight text-navy-900">
              Cookies on this site
            </h2>
            <p id="consent-text" className="mt-3 text-[0.9375rem] leading-relaxed text-ink/75">
              We’d like to use Google Analytics cookies to see how people use our website, so we can improve it. They stay off unless you
              accept. You can change your mind at any time from <strong className="font-semibold text-navy-900">Cookie settings</strong> at the
              bottom of every page.{" "}
              <Link href="/cookie-policy" className="font-medium text-brand-700 underline decoration-brand-700/30 underline-offset-4 hover:decoration-brand-700">
                Cookie policy
              </Link>
            </p>
            {/* Equal weight on purpose: UK PECR / ICO guidance needs rejecting to be as easy as accepting. */}
            <div className="mt-6 grid gap-2.5">
              <button type="button" onClick={() => saveConsent(true)} className="h-12 w-full rounded-lg bg-navy-900 px-5 text-[0.9375rem] font-semibold text-white shadow-xs transition-colors hover:bg-navy-950 focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:outline-none">
                Accept analytics
              </button>
              <button type="button" onClick={() => saveConsent(false)} className="h-12 w-full rounded-lg bg-navy-900 px-5 text-[0.9375rem] font-semibold text-white shadow-xs transition-colors hover:bg-navy-950 focus-visible:ring-[3px] focus-visible:ring-ring/60 focus-visible:ring-offset-2 focus-visible:outline-none">
                Reject analytics
              </button>
            </div>
          </div>
        </dialog>
      )}
    </>
  );
}

/**
 * Inline in <head>: hides the prerendered consent card before first paint when a choice is already stored.
 * Keep the key in step with lib/consent.ts.
 */
export const CONSENT_HIDE_SCRIPT =
  "try{localStorage.getItem('nxtgen_consent')&&document.documentElement.classList.add('consent-set')}catch(e){}";

/** Footer link that reopens the banner (shown only when analytics is configured). */
export function CookieSettingsButton() {
  return (
    <button
      type="button"
      onClick={() => import("@/lib/consent").then((m) => m.openConsentSettings())}
      className="font-medium underline underline-offset-4 hover:text-white"
    >
      Cookie settings
    </button>
  );
}
