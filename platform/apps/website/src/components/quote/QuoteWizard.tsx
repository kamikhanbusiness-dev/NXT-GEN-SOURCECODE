"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode, type Ref } from "react";
import Link from "next/link";
import {
  keysOf,
  type AddOn,
  type Electrics,
  type FloorLevel,
  type InstallType,
  type OutdoorMounting,
  type PipeworkBand,
  type PropertyType,
  type UnitType,
} from "@/config/pricing";
import { useSite } from "@/components/site/SiteProvider";
import { calculateEstimate, formatRange, fromMetres, toMetres, type LengthUnit } from "@/lib/quote/calc";
import { Icon, isIconName, type IconName } from "@/components/ui/icon";
import { contactNeedsEither, splitEmphasis } from "@nxtgen/landing-page-contract";
import { Button, Stars } from "@/components/ui/primitives";
import { Badge } from "@/components/ui/badge";
import { Checkbox as UiCheckbox } from "@/components/ui/checkbox";
import { Card } from "@/components/ui/card";
import { Checkbox, Field, Spinner, TextArea, TextInput, isEmail, isUkPhone, isUkPostcode } from "@/components/forms/fields";
import { submitQuoteRequest } from "@/lib/leads";
import { OptionCards, Segmented, type Option } from "./OptionCards";
import { ROOM_SIZES, RoomCard, parseRoom, presetDims, type RoomErrors, type RoomSize, type RoomState } from "./RoomCard";
import { MobilePriceBar, PriceSummary } from "./PriceSummary";
import { EmailEstimateDialog } from "./EmailEstimateDialog";
import { useEstimatorPreview, usePricing } from "./PricingProvider";
import { withLegalLinks } from "@/components/forms/legal-links";

/* Step options, labels, contact fields and messages come from the admin portal (Quote estimator → Quote form). */
const unitTypeIcons: Record<UnitType, IconName> = { wallSplit: "wind", multiSplit: "snowflake", ducted: "home", cassette: "building" };
const addOnIcons: Record<AddOn, IconName> = { wifi: "sparkles", condensatePump: "wrench", extendedWarranty: "shield", maintenancePlan: "calendar" };

// Hero "quick start" links (?size=small|medium|large) → size preset for the first room.
const heroSizes: Record<string, RoomSize> = { small: "small", medium: "medium", large: "xl" };

let roomSeq = 0;
const newRoom = (patch: Partial<RoomState> = {}): RoomState => ({
  id: `room-${++roomSeq}`,
  name: "",
  type: "bedroom",
  size: "",
  measured: false,
  length: "",
  width: "",
  ceilingHeight: "2.4",
  insulation: "average",
  sun: "medium",
  occupants: 2,
  ...patch,
});

type Contact = { firstName: string; lastName: string; email: string; phone: string; postcode: string; callbackTime: string; notes: string; consent: boolean };

const emptyContact: Contact = { firstName: "", lastName: "", email: "", phone: "", postcode: "", callbackTime: "", notes: "", consent: false };

/* ── Saved progress ─────────────────────────────────────────────────
 * Answers are kept in this browser for a week, so someone who leaves to measure a room
 * (or just gets interrupted) comes back to the step they were on. Consent is never saved.
 */
const STORAGE_KEY = "nxtgen-quote-v1";
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;
type Saved = {
  savedAt: number;
  step: number;
  propertyType: PropertyType;
  buildingType: string;
  propertySize: string;
  unit: LengthUnit;
  rooms: RoomState[];
  unitType: UnitType;
  installType: InstallType;
  pipework: PipeworkBand;
  outdoorMounting: OutdoorMounting;
  floorLevel: FloorLevel;
  electrics: Electrics;
  addOns: AddOn[];
  contact: Omit<Contact, "consent">;
};
const loadSaved = (): Saved | null => {
  try {
    const s = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null") as Saved | null;
    return s && Date.now() - s.savedAt < MAX_AGE_MS && Array.isArray(s.rooms) && s.rooms.length ? s : null;
  } catch {
    return null;
  }
};
const clearSaved = () => {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* storage unavailable (private mode) — nothing to clear */
  }
};

const EXIT_PROMPT_KEY = "nxtgen-quote-exit-prompt";

/** Rough time left, shown next to the step number. */
const timeLeft = ["About 2 minutes", "About 1 minute", "Nearly there", "Last step"];

/* Saved answers are read through useSyncExternalStore: nothing on the server (so hydration matches),
 * the stored answers in the browser. The wizard mounts again once on the client with them as initial state. */
const noSubscribe = () => () => {};
let cachedRaw: string | null | undefined;
let cachedSaved: Saved | null = null;
const savedSnapshot = () => {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(STORAGE_KEY);
  } catch {
    /* storage blocked */
  }
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedSaved = loadSaved();
  }
  return cachedSaved;
};

export function QuoteWizard({ initialSize }: { initialSize?: string }) {
  const isClient = useSyncExternalStore(noSubscribe, () => true, () => false);
  // The admin preview starts blank and never saves progress.
  const preview = useEstimatorPreview();
  // A quick-start link (?size=) starts fresh: the visitor chose a new starting point.
  const saved = useSyncExternalStore(noSubscribe, () => (initialSize || preview ? null : savedSnapshot()), () => null);
  // The key changes once (server render → client), never again, so later saves don't remount the wizard.
  return (
    <>
      {isClient && preview && (
        <p role="status" className="mb-4 rounded-xl bg-amber-50 px-4 py-3 text-center text-sm font-medium text-amber-900 ring-1 ring-amber-200">
          Preview of your unsaved settings. Nothing is sent from here.
        </p>
      )}
      <Wizard key={isClient ? "client" : "server"} initialSize={initialSize} saved={isClient ? saved : null} persist={isClient && !preview} />
    </>
  );
}

function Wizard({ initialSize, saved, persist }: { initialSize?: string; saved: Saved | null; persist: boolean }) {
  const site = useSite();
  const P = usePricing();
  const preview = useEstimatorPreview();
  const F = P.form;
  const steps = [F.steps.property, F.steps.rooms, F.steps.options, F.steps.details];
  const buildingTypes: Record<PropertyType, Option<string>[]> = {
    domestic: F.buildingTypes.domestic.map((b) => ({ value: b.value, label: b.label, icon: (isIconName(b.icon) ? b.icon : "home") as IconName })),
    commercial: F.buildingTypes.commercial.map((b) => ({ value: b.value, label: b.label, icon: (isIconName(b.icon) ? b.icon : "building") as IconName })),
  };
  const propertySizes: Record<PropertyType, Option<string>[]> = {
    domestic: F.propertySizes.domestic.map((x) => ({ value: x.value, label: x.label })),
    commercial: F.propertySizes.commercial.map((x) => ({ value: x.value, label: x.label })),
  };
  const callbackTimes = F.callbackTimes;
  const mode = F.contact;
  // Admin set email and phone both to "optional": either will do, but we need one.
  const either = contactNeedsEither(mode);
  const eitherHint = "We need at least one: phone or email";
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [receipt, setReceipt] = useState<{ reference: string; title: string; message: string } | null>(null);
  const [step, setStep] = useState(() => (saved ? Math.min(Math.max(0, saved.step), 3) : 0));
  const [attempted, setAttempted] = useState<boolean[]>([false, false, false, false]);
  const [status, setStatus] = useState<"idle" | "loading" | "success">("idle");
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  // Spam time-trap: when the wizard was first shown (set after mount, so prerendering stays static).
  const startedAt = useRef(0);
  useEffect(() => {
    startedAt.current = Date.now();
  }, []);
  const topRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const [propertyType, setPropertyType] = useState<PropertyType>(saved?.propertyType ?? "domestic");
  const [buildingType, setBuildingType] = useState(saved?.buildingType ?? "");
  const [propertySize, setPropertySize] = useState(saved?.propertySize ?? "");
  const [unit, setUnit] = useState<LengthUnit>(saved?.unit ?? "m");
  const [rooms, setRooms] = useState<RoomState[]>(() => {
    if (saved) {
      // Keep new room ids unique after restoring.
      roomSeq = Math.max(roomSeq, ...saved.rooms.map((r) => Number(r.id.replace(/\D/g, "")) || 0));
      return saved.rooms;
    }
    // Pre-fill the first room when arriving from the home page quick-start card.
    const preset = initialSize ? heroSizes[initialSize] : undefined;
    const fits = preset && ROOM_SIZES[preset].dims[0] <= F.maxRoomLengthM;
    return [fits ? newRoom({ type: "living", size: preset, ...presetDims(preset, "m") }) : newRoom()];
  });
  const [unitType, setUnitType] = useState<UnitType>(saved?.unitType ?? "wallSplit");
  const [installType, setInstallType] = useState<InstallType>(saved?.installType ?? "new");
  const [pipework, setPipework] = useState<PipeworkBand>(saved?.pipework ?? "upTo5");
  const [outdoorMounting, setOutdoorMounting] = useState<OutdoorMounting>(saved?.outdoorMounting ?? "wallLow");
  const [floorLevel, setFloorLevel] = useState<FloorLevel>(saved?.floorLevel ?? "ground");
  const [electrics, setElectrics] = useState<Electrics>(saved?.electrics ?? "existing");
  const [addOns, setAddOns] = useState<AddOn[]>(saved?.addOns ?? []);
  const [contact, setContact] = useState<Contact>(() => (saved ? { ...emptyContact, ...saved.contact } : emptyContact));
  const [touched, setTouched] = useState<Partial<Record<keyof Contact, boolean>>>({});
  const [restored, setRestored] = useState(!!saved);
  useEffect(() => {
    if (!persist || status === "success") return;
    const rest: Omit<Contact, "consent"> & { consent?: boolean } = { ...contact };
    delete rest.consent; // never remember consent
    const saved: Saved = { savedAt: Date.now(), step, propertyType, buildingType, propertySize, unit, rooms, unitType, installType, pipework, outdoorMounting, floorLevel, electrics, addOns, contact: rest };
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    } catch {
      /* storage full or blocked — progress just isn't kept */
    }
  }, [persist, step, propertyType, buildingType, propertySize, unit, rooms, unitType, installType, pipework, outdoorMounting, floorLevel, electrics, addOns, contact, status]);

  const startOver = () => {
    clearSaved();
    setPropertyType("domestic");
    setBuildingType("");
    setPropertySize("");
    setUnit("m");
    setRooms([newRoom()]);
    setUnitType("wallSplit");
    setInstallType("new");
    setPipework("upTo5");
    setOutdoorMounting("wallLow");
    setFloorLevel("ground");
    setElectrics("existing");
    setAddOns([]);
    setContact(emptyContact);
    setTouched({});
    setAttempted([false, false, false, false]);
    setRestored(false);
    goTo(0);
  };


  const estimate = useMemo(
    () =>
      calculateEstimate({
        propertyType,
        unit,
        rooms: rooms.map(parseRoom),
        unitType,
        installType,
        pipework,
        outdoorMounting,
        floorLevel,
        electrics,
        addOns,
      }, P),
    [propertyType, unit, rooms, unitType, installType, pipework, outdoorMounting, floorLevel, electrics, addOns, P],
  );

  /* ── Validation ───────────────────────────────────────────────────── */
  const errors = useMemo(() => {
    const s1: Record<string, string> = {};
    if (!buildingType) s1.buildingType = "Choose the type of property";
    if (!propertySize) s1.propertySize = "Choose the property size";

    const roomErrors: Record<string, RoomErrors> = {};
    const range = (raw: string, [min, max]: [number, number], label: string, required = true) => {
      if (!raw.trim()) return required ? `Enter the ${label}` : undefined;
      const v = parseFloat(raw);
      if (!Number.isFinite(v) || v <= 0) return `Enter a number greater than 0`;
      const m = toMetres(v, unit);
      if (m < min || m > max) {
        const c = (x: number) => (unit === "ft" ? Math.round(fromMetres(x, "ft")) : x);
        return `Must be between ${c(min)} and ${c(max)} ${unit}`;
      }
    };
    for (const r of rooms) {
      // Size presets only offer dimensions within the limits, so just check one was picked.
      const e: RoomErrors = r.measured
        ? {
            length: range(r.length, [1, F.maxRoomLengthM], "length"),
            width: range(r.width, [1, F.maxRoomLengthM], "width"),
            ceilingHeight: range(r.ceilingHeight, [2, 8], "ceiling height", false),
          }
        : { size: r.size ? undefined : "Choose a size, or enter exact measurements" };
      if (e.size || e.length || e.width || e.ceilingHeight) roomErrors[r.id] = e;
    }

    const s4: Partial<Record<keyof Contact, string>> = {};
    // Which fields are asked, and which are required, is set in the admin portal.
    const check = (k: "lastName" | "email" | "phone" | "postcode", filled: boolean, ok: boolean, missing: string, bad: string) => {
      if (mode[k] === "hidden") return;
      if (!filled) {
        if (mode[k] === "required") s4[k] = missing;
      } else if (!ok) s4[k] = bad;
    };
    if (!contact.firstName.trim()) s4.firstName = "Enter your first name";
    check("lastName", !!contact.lastName.trim(), true, "Enter your last name", "");
    check("email", !!contact.email.trim(), isEmail(contact.email), "Enter your email address", "Enter a valid email address, e.g. name@example.com");
    check("phone", !!contact.phone.trim(), isUkPhone(contact.phone), "Enter your phone number", "Enter a UK phone number, e.g. 07123 456789");
    check("postcode", !!contact.postcode.trim(), isUkPostcode(contact.postcode), "Enter your postcode", "Enter a valid UK postcode, e.g. NG1 5FS");
    if (either && !contact.email.trim() && !contact.phone.trim()) s4.phone = s4.email = "Enter a phone number or an email address";
    if (mode.callbackTime === "required" && !contact.callbackTime) s4.callbackTime = "Choose a time for us to call";
    if (!contact.consent) s4.consent = "Please agree so we can contact you about your quote";
    // Anything the server rejected (it validates against the same settings).
    for (const [k, msg] of Object.entries(serverErrors)) {
      if (k.startsWith("contact.")) s4[k.slice(8) as keyof Contact] ??= msg;
      else if (k === "building") s1.buildingType ??= msg;
      else if (k === "size") s1.propertySize ??= msg;
    }

    return { s1, roomErrors, s4, valid: [!Object.keys(s1).length, !Object.keys(roomErrors).length, true, !Object.keys(s4).length] };
  }, [buildingType, propertySize, rooms, unit, contact, mode, either, F.maxRoomLengthM, serverErrors]);

  const shown = <T,>(i: number, v: T) => (attempted[i] ? v : undefined);
  /** Contact fields check themselves as soon as the visitor leaves a filled-in field (empty ones wait for "submit"). */
  const contactErr = (k: "firstName" | "lastName" | "email" | "phone" | "postcode") =>
    attempted[3] || (touched[k] && contact[k].trim()) ? errors.s4[k] : undefined;
  const touch = (k: keyof Contact) => setTouched((t) => (t[k] ? t : { ...t, [k]: true }));

  /* ── Navigation ───────────────────────────────────────────────────── */
  const goTo = (i: number) => {
    setStep(i);
    requestAnimationFrame(() => {
      topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      headingRef.current?.focus({ preventScroll: true });
    });
  };

  const next = (e?: FormEvent) => {
    e?.preventDefault();
    setAttempted((a) => a.map((v, i) => (i === step ? true : v)));
    if (!errors.valid[step]) {
      requestAnimationFrame(() => (document.querySelector("[aria-invalid=true]") as HTMLElement | null)?.focus());
      return;
    }
    if (step < steps.length - 1) goTo(step + 1);
    else submit();
  };

  /** The answers every request shares (the API re-validates them and recalculates the price). */
  const quoteBody = () => ({
    propertyType,
    building: buildingType,
    size: propertySize,
    unit,
    rooms: rooms.map((r) => {
      const x = parseRoom(r);
      return { name: r.name, type: r.type, length: x.length, width: x.width, ceilingHeight: x.ceilingHeight, insulation: r.insulation, sun: r.sun, occupants: r.occupants };
    }),
    options: { unitType, installType, pipework, outdoorMounting, floorLevel, electrics, addOns },
    startedAt: startedAt.current,
  });

  /* ── "Email me my estimate" ───────────────────────────────────────── */
  // Offered once the property and rooms are answered (so there's a real price) and before the
  // contact step, which already asks for an email.
  const canEmail = errors.valid[0] && errors.valid[1] && !!estimate.installRange && step >= 1 && step < steps.length - 1 && status === "idle";
  const [emailOpen, setEmailOpen] = useState(false);
  // Desktop exit intent: the pointer leaves through the top of the window (towards the tabs or
  // close button). Shown at most once per browser session, and never after an estimate was emailed.
  useEffect(() => {
    if (!canEmail || !window.matchMedia("(pointer: fine)").matches) return;
    const onLeave = (e: MouseEvent) => {
      if (e.relatedTarget || e.clientY > 0) return;
      try {
        if (sessionStorage.getItem(EXIT_PROMPT_KEY)) return;
        sessionStorage.setItem(EXIT_PROMPT_KEY, "1");
      } catch {
        return; // can't remember we asked, so don't risk asking repeatedly
      }
      setEmailOpen(true);
    };
    document.addEventListener("mouseout", onLeave);
    return () => document.removeEventListener("mouseout", onLeave);
  }, [canEmail]);

  /** Structured request: the API re-validates it against the same settings and recalculates the price. */
  async function submit() {
    if (preview) {
      setFailure("This is the admin preview: requests aren't sent from here.");
      return;
    }
    setStatus("loading");
    setFailure(null);
    setServerErrors({});
    // Tell the team which room sizes were picked from presets rather than measured.
    const estimated = rooms
      .map((r, i) => (r.measured || !r.size ? null : `${r.name.trim() || `${P.roomTypes[r.type].label} ${i + 1}`} (${ROOM_SIZES[r.size].label.toLowerCase()})`))
      .filter(Boolean);
    const userNotes = mode.notes === "hidden" ? "" : contact.notes.trim();
    const notes = [userNotes, estimated.length ? `Room sizes estimated by the customer, not measured: ${estimated.join(", ")}.` : ""].filter(Boolean).join("\n\n");
    const result = await submitQuoteRequest({
      ...quoteBody(),
      contact: {
        firstName: contact.firstName,
        lastName: mode.lastName === "hidden" ? "" : contact.lastName,
        email: mode.email === "hidden" ? "" : contact.email,
        phone: mode.phone === "hidden" ? "" : contact.phone,
        postcode: mode.postcode === "hidden" ? "" : contact.postcode,
        callbackTime: mode.callbackTime === "hidden" ? "" : contact.callbackTime,
        notes,
        consent: contact.consent,
      },
    });
    if (!result.ok) {
      const fields = Object.fromEntries(Object.entries(result.fields).map(([k, v]) => [k, v[0] ?? "Check this field"]));
      setServerErrors(fields);
      setFailure(result.error);
      setStatus("idle");
      // Go back to the first step that has a problem.
      const keys = Object.keys(fields);
      const target = keys.some((k) => ["propertyType", "building", "size"].includes(k)) ? 0 : keys.some((k) => k.startsWith("rooms")) ? 1 : keys.some((k) => k.startsWith("options")) ? 2 : 3;
      setAttempted((a) => a.map((v, i) => (i === target ? true : v)));
      if (target !== step) goTo(target);
      return;
    }
    setReceipt({ reference: result.reference, title: result.title, message: result.message });
    setStatus("success");
    clearSaved();
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth" }));
  }

  /* ── Helpers ──────────────────────────────────────────────────────── */
  const updateRoom = (id: string, patch: Partial<RoomState>) => setRooms((rs) => rs.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const switchUnit = (to: LengthUnit) => {
    if (to === unit) return;
    // Convert entered dimensions so switching units never loses data.
    const conv = (v: string) => {
      const n = parseFloat(v);
      return Number.isFinite(n) ? String(Math.round(fromMetres(toMetres(n, unit), to) * 10) / 10) : v;
    };
    setRooms((rs) => rs.map((r) => ({ ...r, length: conv(r.length), width: conv(r.width), ceilingHeight: conv(r.ceilingHeight) })));
    setUnit(to);
  };

  const setC = <K extends keyof Contact>(k: K, v: Contact[K]) => {
    setContact((c) => ({ ...c, [k]: v }));
    setServerErrors((e) => {
      if (!e[`contact.${k}`]) return e;
      const n = { ...e };
      delete n[`contact.${k}`];
      return n;
    });
  };

  /* ── Success screen ───────────────────────────────────────────────── */
  if (status === "success") {
    return (
      <div ref={topRef} className="mx-auto max-w-3xl scroll-mt-28 animate-fade-up py-4">
        <Card className="gap-0 rounded-3xl py-0 text-base shadow-2xl shadow-navy-900/10 ring-black/5">
          <div className="bg-gradient-to-br from-brand-600 to-navy-900 px-6 py-10 text-center text-white sm:px-10">
            <span className="mx-auto grid size-16 place-items-center rounded-full bg-white text-brand-600 shadow-lg">
              <Icon name="check" className="size-8" strokeWidth={3} />
            </span>
            <h2 className="mt-5 text-3xl font-extrabold text-white">{receipt?.title ?? `Thanks, ${contact.firstName}!`}</h2>
            <p className="mt-2 text-brand-100">{receipt?.message}</p>
            {receipt?.reference && receipt.reference !== "Q-RECEIVED" && (
              <p className="mt-3 inline-flex rounded-full bg-white/10 px-3 py-1 text-sm font-semibold tracking-wide">Your reference: {receipt.reference}</p>
            )}
            <p className="mt-6 text-sm text-brand-100">Your estimated installation cost</p>
            <p className="font-display text-4xl font-extrabold">{estimate.installRange && formatRange(estimate.installRange)}</p>
            {estimate.annualRange && <p className="mt-1 text-sm text-brand-100">+ maintenance plan {formatRange(estimate.annualRange)} per year</p>}
          </div>
          <div className="p-6 sm:p-10">
            <h3 className="text-xl font-bold">What happens next?</h3>
            <ol className="mt-6 space-y-5">
              {[
                ["check", "Request received", "Our team has your estimate and room details, so there's nothing more to fill in."],
                contact.phone.trim()
                  ? ["phone", "We'll give you a call", contact.callbackTime ? `An engineer will call you ${callbackTimes.find((c) => c.value === contact.callbackTime)?.label.toLowerCase()} on the next working day.` : "An engineer will call you on the next working day."]
                  : ["mail", "We'll email you", "An engineer will email you on the next working day to arrange your survey."],
                ["calendar", "Free site survey", "We'll visit, confirm the details and give you a fixed, no-obligation price."],
              ].map(([icon, title, text], i) => (
                <li key={title} className="flex gap-4">
                  <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-600">
                    <Icon name={icon as IconName} />
                    <span className="absolute -top-1 -right-1 grid size-5 place-items-center rounded-full bg-accent-600 text-[0.65rem] font-bold text-white">{i + 1}</span>
                  </span>
                  <span>
                    <span className="block font-semibold text-navy-900">{title}</span>
                    <span className="block text-slate-600">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
            <div className="mt-8 flex flex-col gap-3 border-t border-slate-100 pt-8 sm:flex-row sm:flex-wrap">
              <Link href="/" className="inline-flex min-h-12 items-center justify-center rounded-full bg-navy-900 px-6 text-sm font-semibold uppercase tracking-wide text-white hover:bg-navy-800">
                Back to home
              </Link>
              <a href={site.phoneHref} className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-brand-600 px-6 text-sm font-semibold uppercase tracking-wide text-brand-700 hover:bg-brand-50">
                <Icon name="phone" className="size-4" /> Can&apos;t wait? Call {site.phone}
              </a>
              {site.whatsapp && (
                <a
                  href={site.whatsapp}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-emerald-500 px-6 text-sm font-semibold uppercase tracking-wide text-emerald-700 hover:bg-emerald-50"
                >
                  <Icon name="chat" className="size-4" /> WhatsApp us
                </a>
              )}
            </div>
          </div>
        </Card>
      </div>
    );
  }

  /* ── Contact step pieces ──────────────────────────────────────────── */
  const callbackField = (
    <OptionCards
      legend={`When's the best time to call you?${mode.callbackTime === "optional" ? " (optional)" : ""}`}
      value={contact.callbackTime}
      onChange={(v) => setC("callbackTime", v)}
      options={callbackTimes.map((c) => ({ ...c, icon: "clock" as const }))}
      columns={2}
      size="sm"
      error={shown(3, errors.s4.callbackTime)}
    />
  );
  const hasExtras = mode.lastName === "optional" || mode.callbackTime === "optional" || mode.notes !== "hidden";
  // Never hide a field the visitor needs to fix.
  const extrasShown = extrasOpen || !!shown(3, errors.s4.lastName || (mode.callbackTime === "optional" ? errors.s4.callbackTime : undefined));

  /* ── Wizard ───────────────────────────────────────────────────────── */
  return (
    <div ref={topRef} className="scroll-mt-28">
      <Progress steps={steps} step={step} valid={errors.valid} onJump={(i) => i < step && goTo(i)} />

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px] lg:items-start">
        <form onSubmit={next} noValidate className="min-w-0">
          <Card key={step} className="animate-fade-up gap-0 rounded-3xl p-4 text-base shadow-xl shadow-navy-900/5 ring-black/5 sm:p-8">
            {restored && (
              <p role="status" className="mb-5 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-2xl bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
                <Icon name="checkCircle" className="size-4 shrink-0 text-emerald-600" />
                <span className="flex-1">Welcome back. We&apos;ve kept your answers so you can carry on where you left off.</span>
                <button type="button" onClick={startOver} className="font-semibold text-emerald-800 underline underline-offset-4 hover:text-emerald-950">
                  Start over
                </button>
              </p>
            )}
            <p className="flex flex-wrap items-center gap-x-2 text-sm font-bold uppercase tracking-[0.16em] text-accent-600">
              Step {step + 1} of {steps.length}
              <span className="font-medium normal-case tracking-normal text-slate-500">· {timeLeft[step] ?? ""}</span>
            </p>

            {step === 0 && (
              <div className="space-y-10">
                <StepHeading ref={headingRef} title={<Emphasis text={F.steps.property.heading} />} intro={F.steps.property.intro} />
                <OptionCards
                  legend="Is this for a home or a business?"
                  value={propertyType}
                  onChange={(v) => {
                    setPropertyType(v);
                    setBuildingType("");
                  }}
                  options={[
                    { value: "domestic", label: "My home", hint: "Houses, flats, bungalows", icon: "home" },
                    { value: "commercial", label: "My business", hint: "Offices, shops, hospitality", icon: "building" },
                  ]}
                />
                <OptionCards
                  legend="What type of property is it?"
                  value={buildingType}
                  onChange={setBuildingType}
                  options={buildingTypes[propertyType]}
                  columns={3}
                  size="sm"
                  error={shown(0, errors.s1.buildingType)}
                />
                <OptionCards
                  legend={propertyType === "domestic" ? "How many bedrooms?" : "Approximate floor area?"}
                  value={propertySize}
                  onChange={setPropertySize}
                  options={propertySizes[propertyType]}
                  columns={4}
                  size="sm"
                  error={shown(0, errors.s1.propertySize)}
                />
              </div>
            )}

            {step === 1 && (
              <div className="space-y-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <StepHeading
                    ref={headingRef}
                    title={<Emphasis text={F.steps.rooms.heading} />}
                    intro={F.steps.rooms.intro}
                  />
                  <div className="w-44 shrink-0">
                    <Segmented
                      legend="Units"
                      value={unit}
                      onChange={switchUnit}
                      options={[
                        { value: "m", label: "Metres" },
                        { value: "ft", label: "Feet" },
                      ]}
                    />
                  </div>
                </div>

                <div className="space-y-5">
                  {rooms.map((r, i) => (
                    <RoomCard
                      key={r.id}
                      room={r}
                      index={i}
                      unit={unit}
                      unitType={unitType}
                      errors={shown(1, errors.roomErrors[r.id])}
                      canRemove={rooms.length > 1}
                      onChange={(patch) => updateRoom(r.id, patch)}
                      onRemove={() => setRooms((rs) => rs.filter((x) => x.id !== r.id))}
                    />
                  ))}
                </div>

                {rooms.length < F.maxRooms ? (
                  <button
                    type="button"
                    onClick={() => setRooms((rs) => [...rs, newRoom({ ceilingHeight: unit === "m" ? "2.4" : "7.9" })])}
                    className="flex min-h-16 w-full items-center justify-center gap-2 rounded-3xl border-2 border-dashed border-brand-300 font-semibold text-brand-700 transition-colors hover:border-brand-500 hover:bg-brand-50"
                  >
                    <span className="grid size-8 place-items-center rounded-full bg-brand-600 text-white">
                      <Icon name="plus" className="size-4" strokeWidth={3} />
                    </span>
                    Add another room
                  </button>
                ) : (
                  <p className="text-sm text-slate-500">For more than {F.maxRooms} rooms, please call us on {site.phone}.</p>
                )}

                <p className="flex gap-2 rounded-2xl bg-brand-50 p-4 text-sm text-brand-900">
                  <Icon name="info" className="size-5 shrink-0 text-brand-600" />
                  No tape measure needed. A rough size is fine, and we&apos;ll measure properly at the free survey.
                </p>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-10">
                <StepHeading ref={headingRef} title={<Emphasis text={F.steps.options.heading} />} intro={F.steps.options.intro} />
                <OptionCards
                  legend="Type of system"
                  value={unitType}
                  onChange={setUnitType}
                  options={keysOf(P.unitTypes).map((k) => ({
                    value: k,
                    label: P.unitTypes[k].label,
                    hint: P.unitTypes[k].description,
                    icon: unitTypeIcons[k],
                    badge: k === "wallSplit" ? "Popular" : undefined,
                  }))}
                />
                <OptionCards
                  legend="Is this a new install or a replacement?"
                  value={installType}
                  onChange={setInstallType}
                  options={keysOf(P.installType).map((k) => ({ value: k, label: P.installType[k].label, hint: P.installType[k].hint, icon: k === "new" ? "sparkles" : "wrench" }))}
                />
                <OptionCards
                  legend="How far will the outdoor unit be from the indoor unit?"
                  description="The pipe run — up to 5m is included as standard."
                  value={pipework}
                  onChange={setPipework}
                  options={keysOf(P.pipework).map((k) => ({ value: k, label: P.pipework[k].label }))}
                  columns={3}
                  size="sm"
                />
                <OptionCards
                  legend="Where will the outdoor unit go?"
                  value={outdoorMounting}
                  onChange={setOutdoorMounting}
                  options={keysOf(P.outdoorMounting).map((k) => ({ value: k, label: P.outdoorMounting[k].label }))}
                  size="sm"
                />
                <OptionCards
                  legend="Which floor are the rooms on?"
                  description="Choose the highest floor."
                  value={floorLevel}
                  onChange={setFloorLevel}
                  options={keysOf(P.floorLevel).map((k) => ({ value: k, label: P.floorLevel[k].label }))}
                  columns={4}
                  size="sm"
                />
                <OptionCards
                  legend="Electrical supply"
                  description="Each outdoor unit needs its own circuit from your consumer unit."
                  value={electrics}
                  onChange={setElectrics}
                  options={keysOf(P.electrics).map((k) => ({ value: k, label: P.electrics[k].label }))}
                  columns={3}
                  size="sm"
                />
                <fieldset>
                  <legend className="font-display text-lg font-bold text-navy-900">Optional extras</legend>
                  <div className="mt-4 grid gap-3 sm:grid-cols-2">
                    {keysOf(P.addOns).map((k) => {
                      const a = P.addOns[k];
                      const on = addOns.includes(k);
                      return (
                        <label
                          key={k}
                          htmlFor={`addon-${k}`}
                          className={`flex cursor-pointer items-start gap-4 rounded-2xl border-2 bg-white p-4 transition-all has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-ring/40 ${
                            on ? "border-brand-500 bg-brand-50/60" : "border-border hover:-translate-y-0.5 hover:border-brand-300"
                          }`}
                        >
                          <span className={`grid size-10 shrink-0 place-items-center rounded-full ${on ? "bg-secondary text-white" : "bg-brand-100 text-brand-600"}`}>
                            <Icon name={addOnIcons[k]} className="size-5" />
                          </span>
                          <span className="flex-1">
                            <span className="block font-semibold text-navy-900">{a.label}</span>
                            <span className="block text-sm text-muted-foreground">{a.hint}</span>
                            <Badge variant="secondary" className="mt-2 h-6 bg-brand-100 px-2.5 text-sm font-semibold text-brand-800">
                              +{formatRange(a.price)}
                              {a.unit === "perIndoorUnit" ? " per unit" : a.unit === "perSystem" ? " per system" : a.unit === "annual" ? " per unit / year" : ""}
                            </Badge>
                          </span>
                          <UiCheckbox
                            id={`addon-${k}`}
                            checked={on}
                            onCheckedChange={() => setAddOns((s) => (on ? s.filter((x) => x !== k) : [...s, k]))}
                            className="mt-1 size-6 rounded-md border-2 border-input data-checked:border-secondary data-checked:bg-secondary [&_svg]:size-4"
                          />
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-8">
                {/* Price first: the visitor sees what they've earned before we ask who they are. */}
                <section aria-labelledby="estimate-reveal" className="mt-2 animate-fade-up overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 to-navy-900 p-6 text-white sm:p-8">
                  <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.16em] text-brand-200">
                    <Icon name="checkCircle" className="size-4 text-emerald-300" /> Your estimate is ready
                  </p>
                  <h2 id="estimate-reveal" ref={headingRef} tabIndex={-1} className="mt-3 font-display text-3xl font-extrabold tracking-tight text-white tabular-nums outline-none sm:text-4xl">
                    {estimate.installRange ? formatRange(estimate.installRange) : "Your price is being worked out"}
                  </h2>
                  <p className="mt-1 text-sm text-brand-100">
                    Fully installed, {P.pricesIncludeVat ? "inc." : "plus"} VAT · {estimate.rooms.length} {estimate.rooms.length === 1 ? "room" : "rooms"} · {P.unitTypes[unitType].label}
                  </p>
                  {estimate.annualRange && <p className="mt-1 text-sm text-brand-100">+ maintenance plan {formatRange(estimate.annualRange)} per year</p>}
                  <p className="mt-5 border-t border-white/15 pt-4 text-sm text-brand-100">
                    This is an indicative range. Leave your details and an engineer will confirm a fixed, no-obligation price after a free survey.
                  </p>
                </section>

                <StepHeading as="h3" title={<Emphasis text={F.steps.details.heading} />} intro={F.steps.details.intro} />
                <div className="grid gap-5 sm:grid-cols-2">
                  <Field label="First name" required error={contactErr("firstName")}>
                    {(a) => <TextInput {...a} autoComplete="given-name" value={contact.firstName} invalid={!!contactErr("firstName")} onBlur={() => touch("firstName")} onChange={(e) => setC("firstName", e.target.value)} />}
                  </Field>
                  {mode.lastName === "required" && (
                  <Field label="Last name" required error={contactErr("lastName")}>
                    {(a) => <TextInput {...a} autoComplete="family-name" value={contact.lastName} invalid={!!contactErr("lastName")} onBlur={() => touch("lastName")} onChange={(e) => setC("lastName", e.target.value)} />}
                  </Field>
                  )}
                  {mode.email !== "hidden" && (
                  <Field label="Email address" required={mode.email === "required"} error={contactErr("email")} hint={either ? eitherHint : undefined}>
                    {(a) => <TextInput {...a} type="email" autoComplete="email" value={contact.email} invalid={!!contactErr("email")} onBlur={() => touch("email")} onChange={(e) => setC("email", e.target.value)} />}
                  </Field>
                  )}
                  {mode.phone !== "hidden" && (
                  <Field label="Phone number" required={mode.phone === "required"} error={contactErr("phone")} hint={either ? eitherHint : undefined}>
                    {(a) => <TextInput {...a} type="tel" autoComplete="tel" value={contact.phone} invalid={!!contactErr("phone")} onBlur={() => touch("phone")} onChange={(e) => setC("phone", e.target.value)} />}
                  </Field>
                  )}
                  {mode.postcode !== "hidden" && (
                  <Field label="Postcode" required={mode.postcode === "required"} error={contactErr("postcode")} hint="So we can check you're in our service area">
                    {(a) => (
                      <TextInput
                        {...a}
                        autoComplete="postal-code"
                        placeholder="e.g. NG1 5FS"
                        value={contact.postcode}
                        invalid={!!contactErr("postcode")}
                        onBlur={() => touch("postcode")} onChange={(e) => setC("postcode", e.target.value.toUpperCase())}
                      />
                    )}
                  </Field>
                  )}
                </div>

                {mode.callbackTime === "required" && callbackField}

                {/* Optional extras (set to "optional" in the admin portal) stay out of the way until asked for. */}
                {hasExtras && (
                  <div className="rounded-2xl border border-slate-200">
                    <button
                      type="button"
                      onClick={() => setExtrasOpen((o) => !o)}
                      aria-expanded={extrasShown}
                      aria-controls="quote-extras"
                      className="flex w-full items-center gap-3 px-4 py-3 text-left"
                    >
                      <Icon name="plus" className={`size-4 text-brand-600 transition-transform ${extrasShown ? "rotate-45" : ""}`} />
                      <span className="flex-1 text-sm font-semibold text-navy-900">
                        Add more details <span className="font-normal text-slate-500">(optional)</span>
                      </span>
                    </button>
                    <div id="quote-extras" hidden={!extrasShown} className="space-y-6 border-t border-slate-200 p-4">
                      {mode.lastName === "optional" && (
                        <Field label="Last name" error={contactErr("lastName")}>
                          {(a) => <TextInput {...a} autoComplete="family-name" value={contact.lastName} invalid={!!contactErr("lastName")} onBlur={() => touch("lastName")} onChange={(e) => setC("lastName", e.target.value)} />}
                        </Field>
                      )}
                      {mode.callbackTime === "optional" && callbackField}
                      {mode.notes !== "hidden" && (
                        <Field label="Anything else we should know?" hint="Access, parking, preferred dates…">
                          {(a) => <TextArea {...a} rows={3} maxLength={1500} value={contact.notes} onChange={(e) => setC("notes", e.target.value)} />}
                        </Field>
                      )}
                    </div>
                  </div>
                )}

                {F.promises.length > 0 && (
                <div className="rounded-2xl border-2 border-brand-500/30 bg-brand-50/50 p-5">
                  <p className="flex items-center gap-2 font-display font-bold text-navy-900">
                    <Icon name="shield" className="size-5 text-brand-600" /> Our promise to you
                  </p>
                  <ul className="mt-3 grid gap-2 text-sm text-slate-700 sm:grid-cols-3">
                    {F.promises.map((t) => (
                      <li key={t} className="flex items-center gap-2">
                        <Icon name="checkCircle" className="size-4 text-brand-600" /> {t}
                      </li>
                    ))}
                  </ul>
                </div>
                )}

                <Checkbox
                  checked={contact.consent}
                  onCheckedChange={(v) => setC("consent", v)}
                  error={shown(3, errors.s4.consent)}
                  label={withLegalLinks(F.consentText)}
                />
              </div>
            )}

            {attempted[step] && !errors.valid[step] && (
              <p role="alert" className="mt-8 flex items-center gap-2 rounded-xl bg-accent-600/10 px-4 py-3 text-sm font-medium text-accent-700">
                <Icon name="info" className="size-5 shrink-0" /> Please fix the highlighted fields to continue.
              </p>
            )}

            {failure && (
              <p role="alert" className="mt-8 flex items-center gap-2 rounded-xl bg-accent-600/10 px-4 py-3 text-sm font-medium text-accent-700">
                <Icon name="info" className="size-5 shrink-0" /> {failure}
              </p>
            )}

            {/* Reassurance right where the visitor decides to hand over their details. */}
            {step === steps.length - 1 && (
              <ul aria-label="Why customers trust us" className="mt-8 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-slate-600">
                {site.rating && (
                  <li className="flex items-center gap-2">
                    <Stars className="size-4" />
                    <span>
                      <strong className="font-semibold text-navy-900">{site.rating.value}/5</strong> from {site.rating.count} reviews
                    </span>
                  </li>
                )}
                {site.content.quotePage.highlights.slice(0, 2).map((h) => (
                  <li key={h.text} className="flex items-center gap-2">
                    <Icon name={isIconName(h.icon) ? h.icon : "shield"} className="size-4 text-brand-600" /> {h.text}
                  </li>
                ))}
                <li className="flex items-center gap-2">
                  <Icon name="checkCircle" className="size-4 text-brand-600" /> No obligation, no hard sell
                </li>
              </ul>
            )}

            <div className="mt-10 flex flex-col-reverse gap-3 border-t border-slate-100 pt-6 sm:flex-row sm:items-center sm:justify-between">
              {step > 0 ? (
                <button
                  type="button"
                  onClick={() => goTo(step - 1)}
                  className="flex min-h-12 items-center justify-center gap-2 rounded-full px-5 font-semibold text-slate-600 hover:bg-slate-100 hover:text-navy-900"
                >
                  <Icon name="arrowLeft" className="size-5" /> Back
                </button>
              ) : (
                <span />
              )}
              <Button type="submit" size="lg" disabled={status === "loading"} icon={status === "loading" ? undefined : "arrowRight"}>
                {status === "loading" ? (
                  <>
                    <Spinner /> Sending…
                  </>
                ) : step === steps.length - 1 ? (
                  "Request my free survey"
                ) : step === steps.length - 2 ? (
                  "See my price"
                ) : (
                  `Continue to ${steps[step + 1].title.toLowerCase()}`
                )}
              </Button>
            </div>

            {canEmail && (
              <p className="mt-4 text-center sm:text-right">
                <button type="button" onClick={() => setEmailOpen(true)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">
                  <Icon name="mail" className="size-4" /> Not ready yet? Email me this estimate
                </button>
              </p>
            )}
          </Card>
        </form>

        <div className="hidden lg:block">
          <PriceSummary estimate={estimate} />
        </div>
      </div>

      {/* spacer so the fixed mobile price bar never covers the buttons */}
      <div className="h-24 lg:hidden" aria-hidden="true" />
      <MobilePriceBar estimate={estimate} />

      {emailOpen && estimate.installRange && (
        <EmailEstimateDialog
          open
          onClose={() => setEmailOpen(false)}
          range={formatRange(estimate.installRange)}
          consentText={F.consentText}
          initial={{ firstName: contact.firstName, email: contact.email }}
          buildBody={quoteBody}
          onSent={(c) => {
            setContact((x) => ({ ...x, firstName: x.firstName || c.firstName, email: x.email || c.email }));
            try {
              sessionStorage.setItem(EXIT_PROMPT_KEY, "1");
            } catch {
              /* ignore */
            }
          }}
        />
      )}
    </div>
  );
}

/** “Which *rooms* need air conditioning?” → highlighted words in the brand red. */
function Emphasis({ text }: { text: string }) {
  return (
    <>
      {splitEmphasis(text).map((part, i) => (part.em ? <em key={i}>{part.text}</em> : <span key={i}>{part.text}</span>))}
    </>
  );
}

function StepHeading({ title, intro, ref, as: Tag = "h2" }: { title: ReactNode; intro: string; ref?: Ref<HTMLHeadingElement>; as?: "h2" | "h3" }) {
  return (
    <div>
      <Tag
        ref={ref}
        tabIndex={ref ? -1 : undefined}
        className={`font-bold outline-none [&_em]:text-accent-600 [&_em]:not-italic ${Tag === "h2" ? "mt-2 text-2xl sm:text-3xl" : "text-xl sm:text-2xl"}`}
      >
        {title}
      </Tag>
      <p className="mt-2 text-slate-600">{intro}</p>
    </div>
  );
}

function Progress({ steps, step, valid, onJump }: { steps: { title: string }[]; step: number; valid: boolean[]; onJump: (i: number) => void }) {
  return (
    <nav aria-label="Quote progress">
      <div className="relative h-2 overflow-hidden rounded-full bg-slate-200">
        <div
          className="absolute inset-y-0 left-0 rounded-full bg-gradient-to-r from-brand-500 to-brand-600 transition-[width] duration-500 ease-out"
          style={{ width: `${((step + 1) / steps.length) * 100}%` }}
        />
      </div>
      <ol className="mt-4 grid grid-cols-4 gap-2">
        {steps.map((s, i) => {
          const done = i < step && valid[i];
          const current = i === step;
          return (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => onJump(i)}
                disabled={i >= step}
                aria-current={current ? "step" : undefined}
                className="group flex w-full flex-col items-center gap-1.5 text-center disabled:cursor-default sm:flex-row sm:text-left"
              >
                <span
                  className={`grid size-9 shrink-0 place-items-center rounded-full text-sm font-bold transition-all ${
                    done ? "bg-brand-600 text-white group-hover:bg-brand-700" : current ? "bg-accent-600 text-white ring-4 ring-accent-600/20" : "bg-slate-200 text-slate-500"
                  }`}
                >
                  {done ? <Icon name="check" className="size-4" strokeWidth={3} /> : i + 1}
                </span>
                <span className={`text-xs font-semibold sm:text-sm ${current ? "text-navy-900" : "text-slate-500"}`}>{s.title}</span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
