"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/primitives";
import { submitLead } from "@/lib/leads";
import { Checkbox, Field, Spinner, TextArea, TextInput, isEmail, isUkPhone } from "./fields";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const subjects = ["New installation", "Servicing / maintenance", "Repair / breakdown", "Commercial project", "Something else"];
/** `/contact?enquiry=repair` preselects the subject (linked from the repairs and servicing pages). */
const enquiryParam: Record<string, string> = {
  installation: subjects[0],
  servicing: subjects[1],
  repair: subjects[2],
  commercial: subjects[3],
};
const empty = { name: "", email: "", phone: "", subject: "", message: "", consent: false };
type Values = typeof empty;

function validate(v: Values) {
  const e: Partial<Record<keyof Values, string>> = {};
  if (v.name.trim().length < 2) e.name = "Enter your name";
  if (!isEmail(v.email)) e.email = "Enter a valid email address, e.g. name@example.com";
  if (v.phone && !isUkPhone(v.phone)) e.phone = "Enter a UK phone number, or leave blank";
  if (!v.subject) e.subject = "Choose what your enquiry is about";
  if (v.message.trim().length < 10) e.message = "Tell us a little more (at least 10 characters)";
  if (!v.consent) e.consent = "Please agree so we can reply to you";
  return e;
}

const noSubscribe = () => () => {};
const readEnquiry = () => enquiryParam[new URLSearchParams(window.location.search).get("enquiry") ?? ""] ?? "";

export function ContactForm() {
  const [state, setValues] = useState(empty);
  // From the URL on the client, "" while prerendering (so /contact stays static). The visitor's own pick wins.
  const preset = useSyncExternalStore(noSubscribe, readEnquiry, () => "");
  const values = state.subject ? state : { ...state, subject: preset };
  const [submitted, setSubmitted] = useState(false);
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const [failure, setFailure] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Partial<Record<keyof Values, string>>>({});
  // Spam time-trap: when the form was first shown (set after mount, so prerendering stays static).
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const honeypot = useRef<HTMLInputElement>(null);
  const errors = submitted ? { ...serverErrors, ...validate(values) } : {};

  const set = <K extends keyof Values>(k: K, v: Values[K]) => {
    setValues((s) => ({ ...s, [k]: v }));
    setServerErrors((e) => ({ ...e, [k]: undefined }));
  };

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSubmitted(true);
    if (Object.keys(validate(values)).length) {
      // Move focus to the first invalid field for keyboard/screen-reader users.
      requestAnimationFrame(() => (document.querySelector("[aria-invalid=true]") as HTMLElement | null)?.focus());
      return;
    }
    setStatus("loading");
    setFailure(null);
    const result = await submitLead({
      kind: "contact_form",
      fullName: values.name,
      email: values.email,
      phone: values.phone,
      service: values.subject,
      message: values.message,
      website: honeypot.current?.value,
      startedAt: startedAt.current,
    });
    if (result.ok) return setStatus("success");
    // Map API field errors onto the form (fullName → name).
    const f = result.fields;
    setServerErrors({ name: f.fullName?.[0], email: f.email?.[0], phone: f.phone?.[0], message: f.message?.[0] });
    setFailure(result.error);
    setStatus("idle");
  }

  if (status === "success") {
    return (
      <div role="status" className="mt-8 animate-fade-up rounded-2xl bg-brand-50 p-8 text-center">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-brand-600 text-white">
          <Icon name="check" className="size-8" strokeWidth={3} />
        </span>
        <h3 className="mt-5 text-2xl font-bold">Thanks, {values.name.split(" ")[0]}!</h3>
        <p className="mt-2 text-slate-600">We&apos;ve received your message and will get back to you within one working day.</p>
        <button
          type="button"
          onClick={() => {
            setValues(empty);
            setSubmitted(false);
            setFailure(null);
            setStatus("idle");
          }}
          className="mt-6 font-semibold text-brand-700 underline underline-offset-4"
        >
          Send another message
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="mt-8 grid gap-5 sm:grid-cols-2">
      <Field label="Full name" required error={errors.name}>
        {(a) => <TextInput {...a} autoComplete="name" value={values.name} invalid={!!errors.name} onChange={(e) => set("name", e.target.value)} />}
      </Field>
      <Field label="Email" required error={errors.email}>
        {(a) => (
          <TextInput {...a} type="email" autoComplete="email" value={values.email} invalid={!!errors.email} onChange={(e) => set("email", e.target.value)} />
        )}
      </Field>
      <Field label="Phone" error={errors.phone} hint="Optional — for a quicker reply">
        {(a) => (
          <TextInput {...a} type="tel" autoComplete="tel" value={values.phone} invalid={!!errors.phone} onChange={(e) => set("phone", e.target.value)} />
        )}
      </Field>
      <Field label="Enquiry about" required error={errors.subject}>
        {(a) => (
          <Select value={values.subject} onValueChange={(v) => set("subject", v)}>
            <SelectTrigger {...a}>
              <SelectValue placeholder="Please choose…" />
            </SelectTrigger>
            <SelectContent>
              {subjects.map((s) => (
                <SelectItem key={s} value={s}>
                  {s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </Field>
      <Field label="Message" required error={errors.message} className="sm:col-span-2">
        {(a) => (
          <TextArea
            {...a}
            rows={5}
            value={values.message}
            onChange={(e) => set("message", e.target.value)}
            placeholder="Tell us about your property and what you need…"
          />
        )}
      </Field>
      <div className="sm:col-span-2">
        <Checkbox
          checked={values.consent}
          onCheckedChange={(v) => set("consent", v)}
          error={errors.consent}
          label={
            <>
              I agree to be contacted about my enquiry and accept the{" "}
              <Link href="/privacy-policy" className="font-semibold text-accent-700 underline">
                privacy policy
              </Link>
              .
            </>
          }
        />
      </div>
      {/* Honeypot for spam bots — hidden from people and assistive tech */}
      <input ref={honeypot} type="text" name="company_website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
      {failure && (
        <p role="alert" className="rounded-xl bg-accent-600/10 px-4 py-3 font-medium text-accent-700 sm:col-span-2">
          {failure}
        </p>
      )}
      <div className="sm:col-span-2">
        <Button type="submit" size="lg" disabled={status === "loading"} className="w-full sm:w-auto" icon={status === "loading" ? undefined : "arrowRight"}>
          {status === "loading" ? (
            <>
              <Spinner /> Sending…
            </>
          ) : (
            "Send message"
          )}
        </Button>
      </div>
    </form>
  );
}
