"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { validateSubmission, visibleFieldKeys, type Answers, type FieldDefinition, type FileAnswer, type PublishedForm } from "@nxtgen/landing-page-contract";
import { Card } from "@/components/ui/card";
import { Icon } from "@/components/ui/icon";
import { Button, ButtonLink } from "@/components/ui/primitives";
import { submitQuote, uploadQuoteFile } from "@/lib/leads";
import { Checkbox, Field, Spinner, TextArea, TextInput, inputClass } from "@/components/forms/fields";

const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "Europe/London" });

/**
 * The quotation form the owner builds in the admin portal (Form designer, key "quote"), rendered from
 * its published schema. Conditional fields and validation use the same shared rules as the API,
 * which checks everything again. A submission arrives in Sales → Quotations as New.
 */
export function QuoteForm({ form, phone }: { form: PublishedForm; phone?: { display: string; href: string } }) {
  const schema = form.schema;
  const [answers, setAnswers] = useState<Answers>({});
  const [errors, setErrors] = useState<Record<string, string[]>>({});
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const [failure, setFailure] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<{ reference: string; message: string } | null>(null);
  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  // Spam time-trap: when the form was first shown (after mount, so prerendering stays static).
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const honeypot = useRef<HTMLInputElement>(null);
  const visible = visibleFieldKeys(schema, answers);

  const set = (key: string, value: Answers[string]) => {
    setAnswers((a) => ({ ...a, [key]: value }));
    setErrors((e) => (e[key] ? { ...e, [key]: [] } : e));
  };

  async function addFiles(f: FieldDefinition, list: FileList | null) {
    if (!list?.length) return;
    const current = (answers[f.key] as FileAnswer[] | undefined) ?? [];
    const room = (f.validation.maxFiles ?? 5) - current.length;
    const picked = Array.from(list).slice(0, Math.max(room, 0));
    if (!picked.length) return setErrors((e) => ({ ...e, [f.key]: [`You can add up to ${f.validation.maxFiles ?? 5} files`] }));
    setUploading((u) => ({ ...u, [f.key]: true }));
    const added: FileAnswer[] = [];
    for (const file of picked) {
      const r = await uploadQuoteFile(form, f.key, file);
      if ("error" in r) {
        setErrors((e) => ({ ...e, [f.key]: [r.error] }));
        break;
      }
      added.push(r);
    }
    setUploading((u) => ({ ...u, [f.key]: false }));
    if (added.length) set(f.key, [...current, ...added]);
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const check = validateSubmission(schema, answers, { today: today() });
    setErrors(check.errors);
    if (!check.valid) {
      requestAnimationFrame(() => (document.querySelector("[aria-invalid=true]") as HTMLElement | null)?.focus());
      return;
    }
    setStatus("loading");
    setFailure(null);
    const r = await submitQuote(form, check.values, { website: honeypot.current?.value, startedAt: startedAt.current });
    if (r.ok) {
      setReceipt({ reference: r.reference, message: r.message });
      setStatus("success");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setErrors(r.fields);
    setFailure(r.error);
    setStatus("idle");
  }

  if (status === "success" && receipt) {
    return (
      <Card role="status" className="mx-auto max-w-2xl animate-fade-up gap-0 rounded-3xl p-8 text-center text-base shadow-2xl shadow-navy-900/10 ring-black/5 sm:p-12">
        <span className="mx-auto grid size-16 place-items-center rounded-full bg-brand-600 text-white">
          <Icon name="check" className="size-8" strokeWidth={3} />
        </span>
        <h2 className="mt-5 text-3xl font-extrabold">Request received</h2>
        <p className="mt-3 text-lg text-slate-600">{receipt.message}</p>
        {receipt.reference !== "Q-RECEIVED" && (
          <p className="mt-4 text-sm text-slate-500">
            Your reference: <span className="font-mono font-semibold text-navy-900">{receipt.reference}</span>
          </p>
        )}
        {phone && (
          <div className="mt-8">
            <p className="mb-3 text-sm text-slate-500">Prefer to talk?</p>
            <ButtonLink href={phone.href} variant="outline" icon="phone">
              {phone.display}
            </ButtonLink>
          </div>
        )}
      </Card>
    );
  }

  const fields = schema.fields.filter((f) => visible.has(f.key));
  return (
    <Card className="mx-auto max-w-3xl gap-0 rounded-3xl p-5 text-base shadow-xl shadow-navy-900/5 ring-black/5 sm:p-10">
      <form onSubmit={onSubmit} noValidate className="grid gap-5 sm:grid-cols-2">
        {fields.map((f) => {
          const error = errors[f.key]?.[0];
          const span = f.width === "half" ? "" : "sm:col-span-2";
          if (f.type === "checkbox")
            return (
              <div key={f.key} className={`sm:col-span-2`}>
                <Checkbox label={f.label} checked={answers[f.key] === true} onCheckedChange={(v) => set(f.key, v)} error={error} />
              </div>
            );
          return (
            <Field key={f.key} label={f.label} required={f.validation.required} error={error} hint={f.helpText} className={span}>
              {(a) => <Control field={f} a={a} value={answers[f.key]} invalid={!!error} onChange={(v) => set(f.key, v)} onFiles={(l) => addFiles(f, l)} uploading={!!uploading[f.key]} />}
            </Field>
          );
        })}
        {/* Honeypot for spam bots: hidden from people and assistive tech */}
        <input ref={honeypot} type="text" name="company_website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden="true" />
        {failure && (
          <p role="alert" className="rounded-xl bg-accent-600/10 px-4 py-3 font-medium text-accent-700 sm:col-span-2">
            {failure}
          </p>
        )}
        <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-center">
          <Button type="submit" size="lg" disabled={status === "loading" || Object.values(uploading).some(Boolean)} className="w-full sm:w-auto" icon={status === "loading" ? undefined : "arrowRight"}>
            {status === "loading" ? (
              <>
                <Spinner /> Sending…
              </>
            ) : (
              "Request my quotation"
            )}
          </Button>
          {phone && (
            <p className="text-sm text-slate-500">
              or call{" "}
              <a href={phone.href} className="font-semibold text-brand-700 underline underline-offset-4">
                {phone.display}
              </a>
            </p>
          )}
        </div>
      </form>
    </Card>
  );
}

type A = { id: string; "aria-invalid": boolean; "aria-describedby"?: string };

/** One input for a schema field (labels and errors are drawn by <Field>). */
function Control({
  field: f,
  a,
  value,
  invalid,
  onChange,
  onFiles,
  uploading,
}: {
  field: FieldDefinition;
  a: A;
  value: Answers[string];
  invalid: boolean;
  onChange: (v: Answers[string]) => void;
  onFiles: (list: FileList | null) => void;
  uploading: boolean;
}) {
  const text = (value as string | number | undefined) ?? "";
  switch (f.type) {
    case "textarea":
      return <TextArea {...a} rows={4} placeholder={f.placeholder} maxLength={f.validation.maxLength} value={String(text)} onChange={(e) => onChange(e.target.value)} />;
    case "select":
      return (
        <select {...a} value={String(text)} onChange={(e) => onChange(e.target.value)} className={inputClass(invalid)}>
          <option value="">Please choose…</option>
          {f.options?.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      );
    case "radio":
    case "multi_select": {
      const multi = f.type === "multi_select";
      const chosen = multi ? ((value as string[] | undefined) ?? []) : [value];
      return (
        <div role={multi ? "group" : "radiogroup"} aria-labelledby={a.id} aria-invalid={a["aria-invalid"]} aria-describedby={a["aria-describedby"]} className="flex flex-wrap gap-2">
          {f.options?.map((o) => {
            const on = chosen.includes(o.value);
            return (
              <button
                key={o.value}
                type="button"
                role={multi ? "checkbox" : "radio"}
                aria-checked={on}
                onClick={() => onChange(multi ? (on ? (chosen as string[]).filter((x) => x !== o.value) : [...(chosen as string[]), o.value]) : o.value)}
                className={`min-h-12 rounded-xl border-2 px-4 font-semibold transition-colors focus-visible:ring-4 focus-visible:ring-ring/50 focus-visible:outline-none ${
                  on ? "border-brand-600 bg-brand-600 text-white" : "border-input bg-white text-navy-900 hover:border-brand-400"
                }`}
              >
                {o.label}
              </button>
            );
          })}
        </div>
      );
    }
    case "file": {
      const files = (value as FileAnswer[] | undefined) ?? [];
      return (
        <div className="grid gap-2">
          {files.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {files.map((file, i) => (
                <li key={file.path} className="flex items-center gap-2 rounded-full bg-brand-50 py-1 pr-1 pl-3 text-sm text-navy-900">
                  {file.name}
                  <button type="button" aria-label={`Remove ${file.name}`} className="grid size-6 place-items-center rounded-full hover:bg-brand-100" onClick={() => onChange(files.filter((_, j) => j !== i))}>
                    <Icon name="x" className="size-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <label className={`flex min-h-14 cursor-pointer items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 font-semibold text-brand-700 transition-colors hover:border-brand-500 hover:bg-brand-50 ${invalid ? "border-destructive" : "border-brand-300"}`}>
            {uploading ? <span className="size-5 animate-spin rounded-full border-2 border-brand-200 border-t-brand-600" aria-hidden /> : <Icon name="plus" className="size-5" />}
            {uploading ? "Uploading…" : files.length ? "Add more photos" : "Add photos"}
            <input
              id={a.id}
              type="file"
              className="sr-only"
              multiple={(f.validation.maxFiles ?? 1) > 1}
              accept={f.validation.accept?.join(",")}
              disabled={uploading}
              onChange={(e) => {
                onFiles(e.target.files);
                e.target.value = "";
              }}
            />
          </label>
        </div>
      );
    }
    default: {
      const type = { email: "email", phone: "tel", number: "number", date: "date" }[f.type as string] ?? "text";
      const autoComplete =
        f.mapsTo === "customer_name" ? "name" : f.mapsTo === "email" ? "email" : f.mapsTo === "phone" ? "tel" : f.mapsTo === "postcode" ? "postal-code" : f.mapsTo === "address_line" ? "street-address" : undefined;
      return (
        <TextInput
          {...a}
          type={type}
          inputMode={f.type === "number" ? "numeric" : undefined}
          autoComplete={autoComplete}
          placeholder={f.placeholder}
          min={f.type === "number" ? f.validation.min : f.type === "date" ? (f.validation.minDate === "today" ? undefined : f.validation.minDate) : undefined}
          max={f.type === "number" ? f.validation.max : f.type === "date" ? f.validation.maxDate : undefined}
          maxLength={f.validation.maxLength}
          invalid={invalid}
          value={String(text)}
          onChange={(e) => onChange(e.target.value)}
          // "today" is applied when the picker is used, so the prerendered page never bakes in a date.
          onFocus={f.type === "date" && f.validation.minDate === "today" ? (e) => (e.currentTarget.min = today()) : undefined}
        />
      );
    }
  }
}
