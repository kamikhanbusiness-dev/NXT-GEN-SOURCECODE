"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type FormEvent, type ReactNode, type Ref } from "react";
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
import { Button, ButtonLink, Stars } from "@/components/ui/primitives";
import { Badge } from "@/components/ui/badge";
import { Checkbox as UiCheckbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card";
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

/** Step 3 questions: shown as a summary of recommended answers, each opened on its own to change it. */
type OptionKey = "unitType" | "installType" | "pipework" | "outdoorMounting" | "floorLevel" | "electrics" | "addOns";
/** Pause after a tap so the visitor sees their choice land before the next question slides in. */
const AUTO_ADVANCE_MS = 320;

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
  // Step 1 asks one question per screen (q = 0..2); step 3 opens one option at a time (edit), else the summary.
  const [q, setQ] = useState(() => (saved?.step === 0 && saved.buildingType ? 2 : 0));
  const [qTried, setQTried] = useState(false);
  const [edit, setEdit] = useState<OptionKey | null>(null);
  // 0 until the visitor first moves: the first screen paints straight away (no fade), which keeps it fast for LCP.
  const [dir, setDir] = useState<0 | 1 | -1>(0);
  const autoTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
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
  const formRef = useRef<HTMLFormElement>(null);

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
  /**
   * New screen: bring the form up once so the whole card (question + buttons) fits on screen, then stay still —
   * no jumping on every answer. Focus moves to the new heading for screen readers.
   */
  const screenKey = `${step}-${q}-${edit ?? ""}`;
  const shownScreen = useRef(screenKey);
  useEffect(() => {
    // Runs after a new screen is on the page; never on first load, so arriving visitors aren't scrolled.
    if (shownScreen.current === screenKey) return;
    shownScreen.current = screenKey;
    // Focus first: moving focus after starting a smooth scroll cancels the scroll in Chrome.
    headingRef.current?.focus({ preventScroll: true });
    const top = topRef.current?.getBoundingClientRect().top ?? 0;
    const bottom = formRef.current?.getBoundingClientRect().bottom ?? 0;
    if (top < 0 || (bottom > window.innerHeight && top > 120)) topRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [screenKey]);

  const goTo = (i: number) => {
    clearTimeout(autoTimer.current);
    setDir(i >= step ? 1 : -1);
    setStep(i);
    setEdit(null);
    if (i === 0) setQ(i < step ? 2 : 0);
  };
  const toQ = (n: number) => {
    clearTimeout(autoTimer.current);
    setDir(n >= q ? 1 : -1);
    setQ(n);
    setQTried(false);
  };
  const openEdit = (k: OptionKey | null) => {
    clearTimeout(autoTimer.current);
    setDir(k ? 1 : -1);
    setEdit(k);
  };

  const focusInvalid = () => requestAnimationFrame(() => (document.querySelector("[aria-invalid=true]") as HTMLElement | null)?.focus());

  const next = (e?: FormEvent) => {
    e?.preventDefault();
    clearTimeout(autoTimer.current);
    // Inside step 1: one question at a time.
    if (step === 0 && q < 2) {
      if (q === 1 && !buildingType) {
        setQTried(true);
        focusInvalid();
        return;
      }
      toQ(q + 1);
      return;
    }
    // Changing one option in step 3: back to the summary.
    if (step === 2 && edit) {
      openEdit(null);
      return;
    }
    setAttempted((a) => a.map((v, i) => (i === step ? true : v)));
    if (!errors.valid[step]) {
      if (step === 0 && errors.s1.buildingType) toQ(1);
      focusInvalid();
      return;
    }
    if (step < steps.length - 1) goTo(step + 1);
    else submit();
  };
  const back = () => {
    if (step === 0 && q > 0) toQ(q - 1);
    else if (step === 2 && edit) openEdit(null);
    else goTo(step - 1);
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
      if (target === 0) setQ(fields.building ? 1 : 2);
      return;
    }
    setReceipt({ reference: result.reference, title: result.title, message: result.message });
    setStatus("success");
    clearSaved();
    requestAnimationFrame(() => topRef.current?.scrollIntoView({ behavior: "smooth" }));
  }

  // A tap on an answer moves on by itself after a short pause (uses the latest `next`, so validation sees the new answer).
  const nextRef = useRef(next);
  useEffect(() => {
    nextRef.current = next;
  });
  useEffect(() => () => clearTimeout(autoTimer.current), []);
  const autoAdvance = () => {
    clearTimeout(autoTimer.current);
    autoTimer.current = setTimeout(() => nextRef.current(), AUTO_ADVANCE_MS);
  };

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
        <Card className="gap-0 rounded-2xl py-0 text-base shadow-panel ring-navy-900/[0.07]">
          <div className="relative isolate overflow-hidden bg-navy-900 px-6 py-10 text-center text-white sm:px-10">
            <div aria-hidden="true" className="absolute -top-24 left-1/2 -z-10 size-80 -translate-x-1/2 rounded-full bg-(--vibe-glow) opacity-30 blur-3xl" />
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
                  <span className="relative grid size-11 shrink-0 place-items-center rounded-lg border border-border bg-white text-navy-900 shadow-xs">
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
            <div className="mt-8 flex flex-col gap-3 border-t border-border pt-8 sm:flex-row sm:flex-wrap">
              <ButtonLink href="/" variant="dark">
                Back to home
              </ButtonLink>
              <ButtonLink href={site.phoneHref} variant="secondary">
                <Icon name="phone" className="size-4" /> Can&apos;t wait? Call {site.phone}
              </ButtonLink>
              {site.whatsapp && (
                <a
                  href={site.whatsapp}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-white px-5 text-[0.9375rem] font-semibold text-emerald-800 shadow-xs ring-1 ring-emerald-600/30 ring-inset transition-colors hover:bg-emerald-50"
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

  /* ── Screens ──────────────────────────────────────────────────────── */
  const screenAnim = dir === 0 ? "" : `animate-in fade-in-0 duration-300 ease-out ${dir > 0 ? "slide-in-from-right-6" : "slide-in-from-left-6"}`;
  const optionQuestions: Record<OptionKey, { title: string; intro?: string }> = {
    unitType: { title: "Type of system" },
    installType: { title: "Is this a new install or a replacement?" },
    pipework: { title: "How far will the outdoor unit be from the indoor unit?", intro: "The pipe run — up to 5m is included as standard." },
    outdoorMounting: { title: "Where will the outdoor unit go?" },
    floorLevel: { title: "Which floor are the rooms on?", intro: "Choose the highest floor." },
    electrics: { title: "Electrical supply", intro: "Each outdoor unit needs its own circuit from your consumer unit." },
    addOns: { title: "Optional extras" },
  };
  const optionRows: { key: OptionKey; label: string; value: string; icon: IconName }[] = [
    { key: "unitType", label: "Type of system", value: P.unitTypes[unitType].label, icon: unitTypeIcons[unitType] },
    { key: "installType", label: "New install or replacement", value: P.installType[installType].label, icon: installType === "new" ? "sparkles" : "wrench" },
    { key: "pipework", label: "Pipe run", value: P.pipework[pipework].label, icon: "ruler" },
    { key: "outdoorMounting", label: "Outdoor unit", value: P.outdoorMounting[outdoorMounting].label, icon: "home" },
    { key: "floorLevel", label: "Highest floor", value: P.floorLevel[floorLevel].label, icon: "building" },
    { key: "electrics", label: "Electrical supply", value: P.electrics[electrics].label, icon: "gauge" },
    { key: "addOns", label: "Optional extras", value: addOns.length ? addOns.map((k) => P.addOns[k].label).join(", ") : "None added", icon: "plus" },
  ];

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
      <Progress steps={steps} step={step} partial={step === 0 ? (q + 1) / 3 : 1} valid={errors.valid} onJump={(i) => i < step && goTo(i)} />

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px] lg:items-start">
        <form ref={formRef} onSubmit={next} noValidate className="min-w-0">
          <Card className="gap-0 rounded-2xl py-0 text-base shadow-panel ring-navy-900/[0.07] has-data-[slot=card-footer]:pb-0">
            <CardHeader className="flex flex-row flex-wrap items-center gap-x-3 gap-y-1 border-b border-navy-900/[0.06] bg-slate-50/70 px-5 py-3.5 sm:px-8 [.border-b]:pb-3.5">
              <Badge variant="outline" className="h-6 border-navy-900/10 bg-white px-2.5 text-xs font-semibold text-navy-900 shadow-xs">
                Step {step + 1} of {steps.length}
              </Badge>
              <span className="text-sm font-medium text-navy-900">{steps[step].title}</span>
              <span className="ml-auto flex items-center gap-1.5 text-sm text-muted-foreground">
                <Icon name="clock" className="size-3.5" /> {timeLeft[step] ?? ""}
              </span>
            </CardHeader>
            <CardContent className="px-5 py-7 sm:px-8 sm:py-8">
            {restored && (
              <p role="status" className="mb-6 flex flex-wrap items-center gap-x-3 gap-y-1 rounded-xl border border-emerald-200 bg-emerald-50/70 px-4 py-3 text-sm text-emerald-900">
                <Icon name="checkCircle" className="size-4 shrink-0 text-emerald-600" />
                <span className="flex-1">Welcome back. We&apos;ve kept your answers so you can carry on where you left off.</span>
                <button type="button" onClick={startOver} className="font-semibold text-emerald-800 underline underline-offset-4 hover:text-emerald-950">
                  Start over
                </button>
              </p>
            )}

            {step === 0 && (
              <div key={`q${q}`} className={screenAnim}>
                <QuestionHeading
                  ref={headingRef}
                  kicker={
                    <>
                      <Emphasis text={F.steps.property.heading} /> · {q + 1} of 3
                    </>
                  }
                  title={q === 0 ? "Is this for a home or a business?" : q === 1 ? "What type of property is it?" : propertyType === "domestic" ? "How many bedrooms?" : "Approximate floor area?"}
                  intro={q === 0 ? F.steps.property.intro : undefined}
                />
                <div className="mt-6">
                  {q === 0 && (
                    <OptionCards
                      legend="Is this for a home or a business?"
                      legendClassName="sr-only"
                      hotkeys
                      value={propertyType}
                      onChange={(v) => {
                        setPropertyType(v);
                        setBuildingType("");
                      }}
                      onPick={autoAdvance}
                      options={[
                        { value: "domestic", label: "My home", hint: "Houses, flats, bungalows", icon: "home" },
                        { value: "commercial", label: "My business", hint: "Offices, shops, hospitality", icon: "building" },
                      ]}
                    />
                  )}
                  {q === 1 && (
                    <OptionCards
                      legend="What type of property is it?"
                      legendClassName="sr-only"
                      hotkeys
                      value={buildingType}
                      onChange={setBuildingType}
                      onPick={autoAdvance}
                      options={buildingTypes[propertyType]}
                      columns={2}
                      error={qTried || attempted[0] ? errors.s1.buildingType : undefined}
                    />
                  )}
                  {q === 2 && (
                    <OptionCards
                      legend={propertyType === "domestic" ? "How many bedrooms?" : "Approximate floor area?"}
                      legendClassName="sr-only"
                      hotkeys
                      value={propertySize}
                      onChange={setPropertySize}
                      onPick={autoAdvance}
                      options={propertySizes[propertyType]}
                      columns={2}
                      error={shown(0, errors.s1.propertySize)}
                    />
                  )}
                </div>
              </div>
            )}

            {step === 1 && (
              <div key="rooms" className={`space-y-6 ${screenAnim}`}>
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
                    className="group flex min-h-14 w-full items-center justify-center gap-2.5 rounded-xl border border-dashed border-navy-900/20 bg-slate-50/60 text-[0.9375rem] font-medium text-navy-900 transition-colors hover:border-secondary hover:bg-brand-50/60"
                  >
                    <span className="grid size-7 place-items-center rounded-md border border-border bg-white text-navy-900 shadow-xs transition-colors group-hover:border-secondary group-hover:bg-secondary group-hover:text-white">
                      <Icon name="plus" className="size-4" strokeWidth={2.25} />
                    </span>
                    Add another room
                  </button>
                ) : (
                  <p className="text-sm text-slate-500">For more than {F.maxRooms} rooms, please call us on {site.phone}.</p>
                )}

                <p className="flex gap-2.5 rounded-xl border border-brand-200/70 bg-brand-50/60 p-4 text-sm leading-relaxed text-navy-900/85">
                  <Icon name="info" className="size-5 shrink-0 text-brand-600" />
                  No tape measure needed. A rough size is fine, and we&apos;ll measure properly at the free survey.
                </p>
              </div>
            )}

            {step === 2 && !edit && (
              <div key="summary" className={screenAnim}>
                <StepHeading ref={headingRef} title={<Emphasis text={F.steps.options.heading} />} intro={F.steps.options.intro} />
                <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {optionRows.map((r) => (
                    <li key={r.key} className={`min-w-0 ${r.key === "addOns" ? "sm:col-span-2" : ""}`}>
                      <button
                        type="button"
                        onClick={() => openEdit(r.key)}
                        className="group flex h-full w-full items-center gap-3 rounded-xl border border-border bg-white px-3.5 py-2.5 text-left shadow-xs transition-[border-color,background-color] outline-none hover:border-navy-900/20 hover:bg-slate-50/70 focus-visible:ring-[3px] focus-visible:ring-ring/50"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg border border-border bg-white text-navy-900/70 shadow-xs transition-colors group-hover:text-navy-900">
                          <Icon name={r.icon} className="size-4" strokeWidth={1.8} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-xs text-slate-600">{r.label}</span>
                          <span className="block truncate text-[0.9375rem] font-medium text-navy-900">{r.value}</span>
                          <span className="sr-only">, change</span>
                        </span>
                        <span aria-hidden="true" className="grid size-7 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700 transition-colors group-hover:bg-secondary group-hover:text-white">
                          <Icon name="chevronDown" className="size-4 -rotate-90" />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {step === 2 && edit && (
              <div key={edit} className={screenAnim}>
                <QuestionHeading ref={headingRef} kicker={<Emphasis text={F.steps.options.heading} />} title={optionQuestions[edit].title} intro={optionQuestions[edit].intro} />
                <div className="mt-6">
                  {edit === "unitType" && (
                    <OptionCards
                      legend="Type of system"
                      legendClassName="sr-only"
                      hotkeys
                      value={unitType}
                      onChange={setUnitType}
                      onPick={autoAdvance}
                      options={keysOf(P.unitTypes).map((k) => ({
                        value: k,
                        label: P.unitTypes[k].label,
                        hint: P.unitTypes[k].description,
                        icon: unitTypeIcons[k],
                        badge: k === "wallSplit" ? "Popular" : undefined,
                      }))}
                    />
                  )}
                  {edit === "installType" && (
                    <OptionCards
                      legend="Is this a new install or a replacement?"
                      legendClassName="sr-only"
                      hotkeys
                      value={installType}
                      onChange={setInstallType}
                      onPick={autoAdvance}
                      options={keysOf(P.installType).map((k) => ({ value: k, label: P.installType[k].label, hint: P.installType[k].hint, icon: k === "new" ? "sparkles" : "wrench" }))}
                    />
                  )}
                  {edit === "pipework" && (
                    <OptionCards
                      legend="How far will the outdoor unit be from the indoor unit?"
                      legendClassName="sr-only"
                      hotkeys
                      value={pipework}
                      onChange={setPipework}
                      onPick={autoAdvance}
                      options={keysOf(P.pipework).map((k) => ({ value: k, label: P.pipework[k].label }))}
                    />
                  )}
                  {edit === "outdoorMounting" && (
                    <OptionCards
                      legend="Where will the outdoor unit go?"
                      legendClassName="sr-only"
                      hotkeys
                      value={outdoorMounting}
                      onChange={setOutdoorMounting}
                      onPick={autoAdvance}
                      options={keysOf(P.outdoorMounting).map((k) => ({ value: k, label: P.outdoorMounting[k].label }))}
                    />
                  )}
                  {edit === "floorLevel" && (
                    <OptionCards
                      legend="Which floor are the rooms on?"
                      legendClassName="sr-only"
                      hotkeys
                      value={floorLevel}
                      onChange={setFloorLevel}
                      onPick={autoAdvance}
                      options={keysOf(P.floorLevel).map((k) => ({ value: k, label: P.floorLevel[k].label }))}
                    />
                  )}
                  {edit === "electrics" && (
                    <OptionCards
                      legend="Electrical supply"
                      legendClassName="sr-only"
                      hotkeys
                      value={electrics}
                      onChange={setElectrics}
                      onPick={autoAdvance}
                      options={keysOf(P.electrics).map((k) => ({ value: k, label: P.electrics[k].label }))}
                    />
                  )}
                  {edit === "addOns" && (
                <fieldset>
                  <legend className="sr-only">Optional extras</legend>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {keysOf(P.addOns).map((k) => {
                      const a = P.addOns[k];
                      const on = addOns.includes(k);
                      return (
                        <label
                          key={k}
                          htmlFor={`addon-${k}`}
                          className={`group flex cursor-pointer items-start gap-3.5 rounded-xl border bg-white p-4 shadow-xs transition-[border-color,background-color,box-shadow] duration-200 has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50 ${
                            on ? "border-secondary bg-brand-50/70 shadow-[0_0_0_1px_var(--color-secondary),0_6px_20px_-10px_rgb(31_117_179/0.5)]" : "border-border hover:border-navy-900/20 hover:bg-slate-50/70"
                          }`}
                        >
                          <span className={`grid size-10 shrink-0 place-items-center rounded-lg border transition-colors ${on ? "border-secondary bg-secondary text-white" : "border-border bg-white text-navy-900/70"}`}>
                            <Icon name={addOnIcons[k]} className="size-5" strokeWidth={1.8} />
                          </span>
                          <span className="flex-1">
                            <span className="block text-[0.9375rem] font-medium text-navy-900">{a.label}</span>
                            <span className="block text-sm text-muted-foreground">{a.hint}</span>
                            <Badge variant="outline" className="mt-2.5 h-6 border-navy-900/10 bg-white px-2 text-xs font-semibold text-navy-900 tabular-nums">
                              +{formatRange(a.price)}
                              {a.unit === "perIndoorUnit" ? " per unit" : a.unit === "perSystem" ? " per system" : a.unit === "annual" ? " per unit / year" : ""}
                            </Badge>
                          </span>
                          <UiCheckbox
                            id={`addon-${k}`}
                            checked={on}
                            onCheckedChange={() => setAddOns((s) => (on ? s.filter((x) => x !== k) : [...s, k]))}
                            className="mt-0.5 size-[1.125rem] rounded-[5px] border-input shadow-xs data-checked:border-secondary data-checked:bg-secondary [&_svg]:size-3.5"
                          />
                        </label>
                      );
                    })}
                  </div>
                </fieldset>
                  )}
                </div>
              </div>
            )}

            {step === 3 && (
              <div key="details" className={`space-y-8 ${screenAnim}`}>
                {/* Price first: the visitor sees what they've earned before we ask who they are. */}
                <section aria-labelledby="estimate-reveal" className="relative isolate animate-fade-up overflow-hidden rounded-2xl bg-navy-900 p-6 text-white ring-1 ring-navy-900 sm:p-8">
                  <div aria-hidden="true" className="absolute -top-24 -right-16 -z-10 size-72 rounded-full bg-(--vibe-glow) opacity-30 blur-3xl" />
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
                  <div className="rounded-xl border border-border shadow-xs">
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
                <div className="rounded-xl border border-brand-200/70 bg-brand-50/50 p-5">
                  <p className="flex items-center gap-2 font-display font-semibold text-navy-900">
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
              <p role="alert" className="mt-8 flex items-center gap-2 rounded-xl border border-accent-600/20 bg-accent-600/[0.06] px-4 py-3 text-sm font-medium text-accent-700">
                <Icon name="info" className="size-5 shrink-0" /> Please fix the highlighted fields to continue.
              </p>
            )}

            {failure && (
              <p role="alert" className="mt-8 flex items-center gap-2 rounded-xl border border-accent-600/20 bg-accent-600/[0.06] px-4 py-3 text-sm font-medium text-accent-700">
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

            </CardContent>
            <CardFooter className="flex flex-col-reverse gap-3 rounded-none border-t border-navy-900/[0.06] bg-slate-50/70 px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-8">
              {step > 0 || q > 0 ? (
                <Button type="button" variant="outline" onClick={back} className="w-full sm:w-auto">
                  <Icon name="arrowLeft" className="size-4" strokeWidth={2.25} /> Back
                </Button>
              ) : canEmail ? null : (
                <span className="hidden text-sm text-muted-foreground sm:block">Free, no obligation. No details needed to see a price.</span>
              )}
              {canEmail && !edit && (
                <button type="button" onClick={() => setEmailOpen(true)} className="inline-flex items-center justify-center gap-1.5 text-sm font-medium text-brand-700 underline-offset-4 hover:underline sm:mr-auto sm:ml-4">
                  <Icon name="mail" className="size-4" /> Email me this estimate
                </button>
              )}
              <Button type="submit" size="lg" disabled={status === "loading"} icon={status === "loading" ? undefined : "arrowRight"} className="w-full sm:w-auto">
                {status === "loading" ? (
                  <>
                    <Spinner /> Sending…
                  </>
                ) : step === 0 && q < 2 ? (
                  "Next"
                ) : step === 2 && edit ? (
                  "Done"
                ) : step === steps.length - 1 ? (
                  "Request my free survey"
                ) : step === steps.length - 2 ? (
                  "See my price"
                ) : (
                  `Continue to ${steps[step + 1].title.toLowerCase()}`
                )}
              </Button>
            </CardFooter>
          </Card>
        </form>

        <div className="hidden lg:block">
          <PriceSummary estimate={estimate} />
        </div>
      </div>

      {/* Mobile price bar only once there is a price: before that it was an empty panel covering step 1's options
          at 375×812. The spacer keeps it from covering the buttons. */}
      {estimate.installRange && (
        <>
          <div className="h-24 lg:hidden" aria-hidden="true" />
          <MobilePriceBar estimate={estimate} />
        </>
      )}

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
        className={`font-display font-bold tracking-[-0.02em] text-balance text-navy-900 outline-none [&_em]:text-accent-600 [&_em]:not-italic ${Tag === "h2" ? "text-[1.625rem] leading-tight sm:text-[2rem]" : "text-xl sm:text-2xl"}`}
      >
        {title}
      </Tag>
      <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground sm:text-base">{intro}</p>
    </div>
  );
}

/** One-question screen: small context line, the question as the heading, optional helper text. */
function QuestionHeading({ kicker, title, intro, ref }: { kicker: ReactNode; title: ReactNode; intro?: string; ref?: Ref<HTMLHeadingElement> }) {
  return (
    <div>
      <p className="text-sm font-medium text-muted-foreground [&_em]:text-accent-600 [&_em]:not-italic">{kicker}</p>
      <h2 ref={ref} tabIndex={-1} className="mt-1.5 font-display text-[1.625rem] leading-tight font-bold tracking-[-0.02em] text-balance text-navy-900 outline-none sm:text-[2rem]">
        {title}
      </h2>
      {intro && <p className="mt-2 text-[0.9375rem] leading-relaxed text-muted-foreground sm:text-base">{intro}</p>}
    </div>
  );
}

function Progress({ steps, step, partial, valid, onJump }: { steps: { title: string }[]; step: number; partial: number; valid: boolean[]; onJump: (i: number) => void }) {
  return (
    <nav aria-label="Quote progress">
      <ol className="grid grid-cols-4 gap-2 sm:gap-3">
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
                className="group flex w-full flex-col gap-2.5 rounded-md text-left outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-default"
              >
                <span className="relative h-1 overflow-hidden rounded-full bg-navy-900/10">
                  <span
                    className={`absolute inset-y-0 left-0 rounded-full transition-[width,background-color] duration-500 ease-out ${done ? "w-full bg-secondary" : current ? "bg-accent-600" : "w-0"}`}
                    style={current ? { width: `${Math.round(partial * 100)}%` } : undefined}
                  />
                </span>
                <span className={`flex items-center gap-1.5 text-xs font-medium sm:text-sm ${current ? "text-navy-900" : done ? "text-navy-900/80 group-hover:text-navy-900" : "text-muted-foreground"}`}>
                  {done ? (
                    <Icon name="checkCircle" className="size-4 shrink-0 text-secondary" />
                  ) : (
                    <span className={`hidden font-mono text-xs tabular-nums sm:inline ${current ? "text-accent-600" : ""}`}>{String(i + 1).padStart(2, "0")}</span>
                  )}
                  <span className="truncate">{s.title}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
