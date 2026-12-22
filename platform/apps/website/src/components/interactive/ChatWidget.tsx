"use client";

import { Suspense, useState, type FormEvent } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSite } from "@/components/site/SiteProvider";
import { Icon } from "@/components/ui/icon";
import { isUkPhone, Spinner } from "@/components/forms/fields";
import { submitLead } from "@/lib/leads";

/**
 * Floating red chat bubble with a quick-help panel and a "request a
 * callback" mini form. Prototype: the callback request is simulated.
 */
export function ChatWidget() {
  return (
    <Suspense fallback={<ChatWidgetView pathname="" />}>
      <ChatWidgetWithPath />
    </Suspense>
  );
}

function ChatWidgetWithPath() {
  return <ChatWidgetView pathname={usePathname()} />;
}

function ChatWidgetView({ pathname }: { pathname: string }) {
  const site = useSite();
  const chat = site.content.chat;
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [state, setState] = useState<"idle" | "error" | "sending" | "sent">("idle");
  const [error, setError] = useState("Please enter your name and a UK phone number.");
  const [startedAt, setStartedAt] = useState(0);

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (name.trim().length < 2 || !isUkPhone(phone)) {
      setError("Please enter your name and a UK phone number.");
      return setState("error");
    }
    setState("sending");
    const result = await submitLead({ kind: "callback", fullName: name, phone, message: "Callback requested from the website chat", startedAt });
    if (result.ok) return setState("sent");
    setError(result.fields.phone?.[0] ?? result.fields.fullName?.[0] ?? result.error);
    setState("error");
  }

  // Switched off in Site settings → Website copy → Chat.
  if (!chat.enabled) return null;

  return (
    // On the quote page the mobile price bar owns the bottom of the screen.
    <div className={`fixed right-4 bottom-20 z-40 flex-col items-end gap-3 sm:right-6 sm:bottom-6 ${pathname === "/get-a-quote" ? "hidden lg:flex" : "flex"}`}>
      {open && (
        <div
          id="chat-panel"
          role="dialog"
          aria-label="Chat with us"
          className="w-[min(22rem,calc(100vw-2rem))] origin-bottom-right animate-pop-in overflow-hidden rounded-3xl bg-white shadow-[0_24px_60px_-12px_rgba(7,11,24,0.45)] ring-1 ring-black/5"
        >
          <div className="bg-navy-900 p-5 text-white">
            <div className="flex items-center gap-3">
              <span className="relative grid size-11 place-items-center rounded-full bg-white text-accent-600">
                <Icon name="engineer" className="size-6" />
                <span className="absolute right-0 bottom-0 size-3 rounded-full bg-emerald-400 ring-2 ring-navy-900" />
              </span>
              <div>
                <p className="font-display font-bold">{chat.teamName || site.shortName}</p>
                {chat.replyTime && <p className="text-sm text-white/70">{chat.replyTime}</p>}
              </div>
            </div>
          </div>
          <div className="space-y-4 p-5">
            {chat.greeting && (
              <p className="w-fit max-w-[85%] rounded-2xl rounded-tl-sm bg-mist px-4 py-3 text-sm">{chat.greeting}</p>
            )}
            <div className="grid gap-2">
              {chat.quickLinks.map((l) => {
                const href = l.href === "{phoneHref}" ? site.phoneHref : l.href;
                const cls = "flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold transition-colors hover:border-brand-400 hover:bg-brand-50";
                return href.startsWith("/") ? (
                  <Link key={`${l.label}-${href}`} href={href} onClick={() => setOpen(false)} className={cls}>
                    {l.label} <Icon name="arrowRight" className="size-4 text-brand-600" />
                  </Link>
                ) : (
                  <a key={`${l.label}-${href}`} href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className={cls}>
                    {l.label} <Icon name="arrowRight" className="size-4 text-brand-600" />
                  </a>
                );
              })}
              {chat.showCall && (
                <a href={site.phoneHref} className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold transition-colors hover:border-brand-400 hover:bg-brand-50">
                  Call {site.phone} <Icon name="phone" className="size-4 text-brand-600" />
                </a>
              )}
              {chat.showWhatsApp && site.whatsapp && (
                <a href={site.whatsapp} target="_blank" rel="noreferrer" className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm font-semibold transition-colors hover:border-emerald-400 hover:bg-emerald-50">
                  Message us on WhatsApp <Icon name="chat" className="size-4 text-emerald-600" />
                </a>
              )}
            </div>

            {!chat.showCallback ? null : state === "sent" ? (
              <p role="status" className="animate-pop-in rounded-2xl bg-emerald-50 p-4 text-sm font-medium text-emerald-800">
                Thanks {name.split(" ")[0]}! {chat.thanksMessage}
              </p>
            ) : (
              <form onSubmit={submit} noValidate className="space-y-2 border-t border-slate-100 pt-4">
                {chat.callbackTitle && <p className="text-sm font-semibold text-navy-900">{chat.callbackTitle}</p>}
                <input
                  aria-label="Your name"
                  placeholder="Your name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-11 w-full rounded-xl border border-slate-300 px-3 text-sm focus:border-brand-400 focus:ring-4 focus:ring-brand-400/20 focus:outline-none"
                />
                <div className="flex gap-2">
                  <input
                    aria-label="Phone number"
                    type="tel"
                    placeholder="Phone number"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="h-11 min-w-0 flex-1 rounded-xl border border-slate-300 px-3 text-sm focus:border-brand-400 focus:ring-4 focus:ring-brand-400/20 focus:outline-none"
                  />
                  <button type="submit" disabled={state === "sending"} aria-label="Request callback" className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent-600 text-white hover:bg-accent-700">
                    {state === "sending" ? <Spinner /> : <Icon name="send" className="size-5" />}
                  </button>
                </div>
                {state === "error" && (
                  <p role="alert" className="text-xs font-medium text-accent-700">
                    {error}
                  </p>
                )}
                <p className="text-xs text-ink/60">
                  We only use your details to call you back. See our{" "}
                  <Link href="/privacy-policy" className="underline">
                    privacy policy
                  </Link>
                  .
                </p>
              </form>
            )}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={() => {
          if (!open) setStartedAt(Date.now()); // spam time-trap starts when the panel opens
          setOpen((o) => !o);
        }}
        aria-expanded={open}
        aria-controls="chat-panel"
        aria-label={open ? "Close chat" : "Chat with us"}
        className="relative grid size-16 place-items-center rounded-full bg-accent-600 text-white shadow-[0_12px_30px_-8px_rgba(200,54,58,0.7)] transition-transform hover:scale-110 active:scale-95"
      >
        {!open && <span className="absolute inset-0 animate-ping rounded-full bg-accent-600 opacity-30" aria-hidden="true" />}
        <Icon name={open ? "x" : "chat"} className="relative size-7" />
      </button>
    </div>
  );
}
