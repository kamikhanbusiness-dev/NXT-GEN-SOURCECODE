"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/primitives";
import { Checkbox, Field, Spinner, TextInput, isEmail } from "@/components/forms/fields";
import { emailEstimate } from "@/lib/leads";
import { useEstimatorPreview } from "./PricingProvider";
import { withLegalLinks } from "@/components/forms/legal-links";

/**
 * "Email me my estimate": for visitors who aren't ready to request a survey yet.
 * Native <dialog> gives focus trapping, Escape to close and an inert page behind it.
 */
export function EmailEstimateDialog({
  open,
  onClose,
  range,
  consentText,
  initial,
  buildBody,
  onSent,
}: {
  open: boolean;
  onClose: () => void;
  /** The estimate shown in the dialog, e.g. "£1,600 – £2,000". */
  range: string;
  consentText: string;
  initial: { firstName: string; email: string };
  /** The wizard's answers so far, ready for the API (the contact part is added here). */
  buildBody: () => Record<string, unknown>;
  onSent: (contact: { firstName: string; email: string }) => void;
}) {
  const preview = useEstimatorPreview();
  const ref = useRef<HTMLDialogElement>(null);
  const [firstName, setFirstName] = useState(initial.firstName);
  const [email, setEmail] = useState(initial.email);
  const [consent, setConsent] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [failure, setFailure] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});

  // Keep the <dialog> element in step with `open` (an external system as far as React is concerned).
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  const errors = {
    firstName: !firstName.trim() ? "Enter your first name" : serverErrors["contact.firstName"],
    email: !email.trim() ? "Enter your email address" : !isEmail(email) ? "Enter a valid email address, e.g. name@example.com" : serverErrors["contact.email"],
    consent: consent ? undefined : "Please agree so we can email you",
  };
  const show = (e?: string) => (attempted ? e : undefined);

  async function send(e: FormEvent) {
    e.preventDefault();
    setAttempted(true);
    if (errors.firstName || errors.email || errors.consent) return;
    if (preview) {
      setFailure("This is the admin preview: emails aren't sent from here.");
      return;
    }
    setState("sending");
    setFailure(null);
    setServerErrors({});
    const contact = { firstName: firstName.trim(), email: email.trim(), consent: true };
    const result = await emailEstimate({ ...buildBody(), contact });
    if (!result.ok) {
      setServerErrors(Object.fromEntries(Object.entries(result.fields).map(([k, v]) => [k, v[0] ?? "Check this field"])));
      // Problems outside this dialog (rooms, property) mean the wizard needs attention first.
      const elsewhere = Object.keys(result.fields).some((k) => !k.startsWith("contact."));
      setFailure(elsewhere ? "Some of your answers need checking first. Close this and look for the highlighted fields." : result.error);
      setState("idle");
      return;
    }
    setState("sent");
    onSent({ firstName: contact.firstName, email: contact.email });
  }

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()} // click on the backdrop
      aria-labelledby="email-estimate-title"
      className="m-auto w-[min(32rem,calc(100vw-2rem))] rounded-3xl p-0 text-base text-foreground shadow-2xl backdrop:bg-navy-950/60 backdrop:backdrop-blur-sm open:animate-pop-in"
    >
      <div className="relative bg-gradient-to-br from-brand-600 to-navy-900 px-6 pt-7 pb-6 text-white sm:px-8">
        <button type="button" onClick={onClose} aria-label="Close" className="absolute top-4 right-4 grid size-10 place-items-center rounded-full text-white/80 hover:bg-white/10 hover:text-white">
          <Icon name="x" className="size-5" />
        </button>
        <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-brand-200">
          <Icon name="mail" className="size-4" /> Not ready yet?
        </p>
        <h2 id="email-estimate-title" className="mt-2 pr-8 text-2xl font-extrabold text-white">
          {state === "sent" ? "On its way to your inbox" : "Email me this estimate"}
        </h2>
        <p className="mt-1 font-display text-3xl font-extrabold tabular-nums">{range}</p>
      </div>

      {state === "sent" ? (
        <div className="space-y-5 p-6 sm:p-8">
          <p className="flex gap-3 text-slate-700">
            <Icon name="checkCircle" className="mt-0.5 size-5 shrink-0 text-emerald-600" />
            <span>
              We&apos;ve sent your estimate to <strong className="text-navy-900">{email.trim()}</strong>. Your answers are saved on this device too, so you can come back and
              book your free survey whenever you&apos;re ready.
            </span>
          </p>
          <Button type="button" onClick={onClose} className="w-full">
            Back to my quote
          </Button>
        </div>
      ) : (
        <form onSubmit={send} noValidate className="space-y-5 p-6 sm:p-8">
          <p className="text-slate-600">We&apos;ll send you this price and a link back to your answers. No call unless you ask for one.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="First name" required error={show(errors.firstName)}>
              {(a) => <TextInput {...a} autoComplete="given-name" value={firstName} invalid={!!show(errors.firstName)} onChange={(e) => setFirstName(e.target.value)} />}
            </Field>
            <Field label="Email address" required error={show(errors.email)}>
              {(a) => <TextInput {...a} type="email" autoComplete="email" value={email} invalid={!!show(errors.email)} onChange={(e) => setEmail(e.target.value)} />}
            </Field>
          </div>
          <Checkbox checked={consent} onCheckedChange={setConsent} error={show(errors.consent)} label={withLegalLinks(consentText)} />
          {failure && (
            <p role="alert" className="flex items-center gap-2 rounded-xl bg-accent-600/10 px-4 py-3 text-sm font-medium text-accent-700">
              <Icon name="info" className="size-5 shrink-0" /> {failure}
            </p>
          )}
          <Button type="submit" disabled={state === "sending"} icon={state === "sending" ? undefined : "send"} className="w-full">
            {state === "sending" ? (
              <>
                <Spinner /> Sending…
              </>
            ) : (
              "Email my estimate"
            )}
          </Button>
        </form>
      )}
    </dialog>
  );
}
