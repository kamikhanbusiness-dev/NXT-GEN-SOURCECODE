"use client";

import Link from "next/link";
import Script from "next/script";
import { useEffect, useState, useSyncExternalStore } from "react";
import { captureFirstTouch, persistFirstTouch } from "@/lib/attribution";
import { track } from "@/lib/analytics";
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
  const raw = useSyncExternalStore(subscribeConsent, readConsentRaw, () => "ssr");
  const choice = raw && raw !== "ssr" ? safeParse(raw) : null;
  const decided = raw === "ssr" ? true : choice !== null;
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

  if (!measurementId) return null;
  const showBanner = !decided || open;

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

      {showBanner && (
        <div
          role="dialog"
          aria-labelledby="consent-title"
          aria-describedby="consent-text"
          className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-2xl rounded-2xl bg-white p-5 shadow-2xl ring-1 ring-black/10 sm:bottom-5 sm:p-6"
        >
          <h2 id="consent-title" className="font-display text-xl font-bold text-navy-900">
            Cookies on this site
          </h2>
          <p id="consent-text" className="mt-2 text-base leading-relaxed text-ink/80">
            We’d like to use Google Analytics cookies to see how people use our website, so we can improve it. They stay off unless you
            accept. You can change your mind at any time from <strong>Cookie settings</strong> at the bottom of every page.{" "}
            <Link href="/cookie-policy" className="font-medium text-brand-600 underline underline-offset-4">
              Cookie policy
            </Link>
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => saveConsent(true)}
              className="min-h-12 rounded-full bg-navy-900 px-6 font-bold text-white hover:bg-navy-950 focus-visible:ring-4 focus-visible:ring-ring/60 focus-visible:outline-none"
            >
              Accept analytics
            </button>
            <button
              type="button"
              onClick={() => saveConsent(false)}
              className="min-h-12 rounded-full bg-navy-900 px-6 font-bold text-white hover:bg-navy-950 focus-visible:ring-4 focus-visible:ring-ring/60 focus-visible:outline-none"
            >
              Reject analytics
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** Footer link that reopens the banner (shown only when analytics is configured). */
export function CookieSettingsButton() {
  return (
    <button
      type="button"
      onClick={() => import("@/lib/consent").then((m) => m.openConsentSettings())}
      className="font-medium underline underline-offset-4 hover:text-navy-900/70"
    >
      Cookie settings
    </button>
  );
}
