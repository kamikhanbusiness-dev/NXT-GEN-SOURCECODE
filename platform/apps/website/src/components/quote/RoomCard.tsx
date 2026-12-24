"use client";

import { useState } from "react";
import { keysOf, type InsulationLevel, type RoomType, type SunExposure, type UnitType } from "@/config/pricing";
import { fromMetres, roomLoadWatts, sizeUnits, type LengthUnit } from "@/lib/quote/calc";
import { usePricing } from "./PricingProvider";
import { Icon } from "@/components/ui/icon";
import { Field, TextInput } from "@/components/forms/fields";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { OptionCards, Segmented } from "./OptionCards";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

/**
 * Typical room footprints (metres) for visitors who don't know their measurements.
 * Choosing one fills in length/width behind the scenes, so the estimate and the API
 * request are unchanged; the request notes flag these rooms as estimated.
 */
export const ROOM_SIZES = {
  small: { label: "Small", examples: "Box room, study", dims: [3.5, 3.2] },
  medium: { label: "Medium", examples: "Double bedroom, office", dims: [5, 4.5] },
  large: { label: "Large", examples: "Lounge, main bedroom", dims: [6.5, 5] },
  xl: { label: "Extra large", examples: "Open-plan, kitchen-diner", dims: [8, 5.5] },
} as const satisfies Record<string, { label: string; examples: string; dims: readonly [number, number] }>;
export type RoomSize = keyof typeof ROOM_SIZES;

/** Length/width strings for a size preset, in the unit the visitor is using. */
export const presetDims = (size: RoomSize, unit: LengthUnit) => {
  const conv = (m: number) => String(Math.round(fromMetres(m, unit) * 10) / 10);
  const [l, w] = ROOM_SIZES[size].dims;
  return { length: conv(l), width: conv(w) };
};

export type RoomState = {
  id: string;
  name: string;
  type: RoomType;
  /** Chosen size preset ("" until picked). Ignored while `measured` is true. */
  size: RoomSize | "";
  /** true = visitor typed exact dimensions; false = dimensions come from `size`. */
  measured: boolean;
  length: string;
  width: string;
  ceilingHeight: string;
  insulation: InsulationLevel;
  sun: SunExposure;
  occupants: number;
};

export type RoomErrors = Partial<Record<"size" | "length" | "width" | "ceilingHeight", string>>;

export const parseRoom = (r: RoomState) => ({
  ...r,
  length: parseFloat(r.length),
  width: parseFloat(r.width),
  ceilingHeight: parseFloat(r.ceilingHeight),
});

export function RoomCard({
  room,
  index,
  unit,
  unitType,
  errors,
  canRemove,
  onChange,
  onRemove,
}: {
  room: RoomState;
  index: number;
  unit: LengthUnit;
  unitType: UnitType;
  errors?: RoomErrors;
  canRemove: boolean;
  onChange: (patch: Partial<RoomState>) => void;
  onRemove: () => void;
}) {
  const P = usePricing();
  const [tuneOpen, setTuneOpen] = useState(false);
  const load = roomLoadWatts(parseRoom(room), unit, P);
  const kw = load ? load.watts / 1000 : 0;
  const units = load ? sizeUnits(kw, unitType, P) : [];
  const title = room.name.trim() || `${P.roomTypes[room.type].label} ${index + 1}`;
  // Only offer presets that fit within the admin's maximum room length.
  const sizes = keysOf(ROOM_SIZES).filter((k) => ROOM_SIZES[k].dims[0] <= P.form.maxRoomLengthM);
  const tuneId = `${room.id}-tune`;
  const tuneSummary = [
    `${P.cooling.insulation[room.insulation].label} insulation`,
    `${P.cooling.sunExposure[room.sun].label.toLowerCase()} sun`,
    `${room.occupants} ${room.occupants === 1 ? "person" : "people"}`,
  ].join(" · ");

  const chooseSize = (size: RoomSize) => onChange({ size, ...presetDims(size, unit) });
  const useMeasurements = () => onChange({ measured: true }); // keeps any preset values as a starting point
  const useEstimate = () => onChange(room.size ? { measured: false, ...presetDims(room.size, unit) } : { measured: false, length: "", width: "" });

  return (
    <Card role="group" aria-label={title} className="animate-fade-up gap-0 rounded-xl py-0 text-base shadow-xs ring-navy-900/[0.08]">
      <CardHeader className="flex items-center gap-3 rounded-none border-b border-navy-900/[0.06] bg-slate-50/70 px-4 py-2.5 sm:px-5 [.border-b]:pb-2.5">
        <span className="grid size-7 place-items-center rounded-md bg-navy-900 text-xs font-semibold text-white tabular-nums">{index + 1}</span>
        <CardTitle className="min-w-0 flex-1">
          <h3 className="truncate font-display text-[0.9375rem] font-semibold text-navy-900">{title}</h3>
        </CardTitle>
        {canRemove && (
          <button
            type="button"
            onClick={onRemove}
            className="flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-slate-500 transition-colors hover:bg-accent-600/[0.08] hover:text-accent-700"
          >
            <Icon name="trash" className="size-4" /> Remove
          </button>
        )}
      </CardHeader>

      <CardContent className="grid gap-5 p-5 sm:p-6">
        <Field label="Room type">
          {(a) => (
            <Select value={room.type} onValueChange={(v) => onChange({ type: v as RoomType })}>
              <SelectTrigger {...a}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {keysOf(P.roomTypes).map((k) => (
                  <SelectItem key={k} value={k}>
                    {P.roomTypes[k].label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </Field>

        {room.measured ? (
          <div>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {(
                [
                  ["length", "Length"],
                  ["width", "Width"],
                  ["ceilingHeight", "Ceiling height"],
                ] as const
              ).map(([key, label]) => (
                <Field key={key} label={`${label} (${unit})`} error={errors?.[key]} required={key !== "ceilingHeight"}>
                  {(a) => (
                    <div className="relative">
                      <TextInput
                        {...a}
                        type="number"
                        inputMode="decimal"
                        min={0}
                        step={0.1}
                        value={room[key]}
                        invalid={!!errors?.[key]}
                        placeholder={key === "ceilingHeight" ? (unit === "m" ? "2.4" : "8") : "0.0"}
                        onChange={(e) => onChange({ [key]: e.target.value })}
                      />
                      <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-slate-400">{unit}</span>
                    </div>
                  )}
                </Field>
              ))}
            </div>
            <button type="button" onClick={useEstimate} className="mt-3 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">
              Don&apos;t know the measurements? Pick a size instead
            </button>
          </div>
        ) : (
          <div>
            <OptionCards
              legend="Roughly how big is it?"
              value={room.size}
              onChange={chooseSize}
              columns={2}
              size="sm"
              error={errors?.size}
              options={sizes.map((k) => {
                const [l, w] = ROOM_SIZES[k].dims;
                return { value: k, label: ROOM_SIZES[k].label, hint: `~${Math.round(l * w)} m² · ${ROOM_SIZES[k].examples}` };
              })}
            />
            <button type="button" onClick={useMeasurements} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-700 underline-offset-4 hover:underline">
              <Icon name="ruler" className="size-4" /> I know the exact measurements
            </button>
          </div>
        )}

        <div className="rounded-xl border border-border">
          <button
            type="button"
            onClick={() => setTuneOpen((o) => !o)}
            aria-expanded={tuneOpen}
            aria-controls={tuneId}
            className="flex w-full items-center gap-3 px-4 py-3 text-left"
          >
            <span className="flex-1">
              <span className="block text-sm font-semibold text-navy-900">Fine-tune this room <span className="font-normal text-slate-600">(optional)</span></span>
              {!tuneOpen && <span className="block text-xs text-slate-600">{tuneSummary}</span>}
            </span>
            <Icon name="chevronDown" className={`size-5 text-slate-500 transition-transform ${tuneOpen ? "rotate-180" : ""}`} />
          </button>
          <div id={tuneId} hidden={!tuneOpen} className="grid gap-4 border-t border-slate-200 p-4">
            <Field label="Room name" hint="Optional, e.g. “Master bedroom”">
              {(a) => <TextInput {...a} value={room.name} maxLength={40} onChange={(e) => onChange({ name: e.target.value })} />}
            </Field>
            <div className="grid gap-4 sm:grid-cols-[1fr_1fr_auto]">
              <Segmented
                legend="Insulation"
                value={room.insulation}
                onChange={(v) => onChange({ insulation: v })}
                options={keysOf(P.cooling.insulation).map((k) => ({ value: k, label: P.cooling.insulation[k].label, title: P.cooling.insulation[k].hint }))}
              />
              <Segmented
                legend="Sun exposure"
                value={room.sun}
                onChange={(v) => onChange({ sun: v })}
                options={keysOf(P.cooling.sunExposure).map((k) => ({ value: k, label: P.cooling.sunExposure[k].label, title: P.cooling.sunExposure[k].hint }))}
              />
              <fieldset>
                <legend className="mb-1.5 text-sm font-medium text-navy-900">People</legend>
                <div className="flex items-center rounded-lg bg-slate-100 p-1 ring-1 ring-navy-900/[0.04] ring-inset">
                  <button
                    type="button"
                    aria-label="Fewer people"
                    disabled={room.occupants <= 0}
                    onClick={() => onChange({ occupants: room.occupants - 1 })}
                    className="grid size-10 place-items-center rounded-lg text-navy-900 hover:bg-white disabled:opacity-40"
                  >
                    <Icon name="minus" className="size-4" />
                  </button>
                  <output className="w-10 text-center font-semibold text-navy-900" aria-live="polite">
                    {room.occupants}
                  </output>
                  <button
                    type="button"
                    aria-label="More people"
                    disabled={room.occupants >= 50}
                    onClick={() => onChange({ occupants: room.occupants + 1 })}
                    className="grid size-10 place-items-center rounded-lg text-navy-900 hover:bg-white disabled:opacity-40"
                  >
                    <Icon name="plus" className="size-4" />
                  </button>
                </div>
              </fieldset>
            </div>
          </div>
        </div>

        {/* Live per-room result */}
        <div
          aria-live="polite"
          className={`grid grid-cols-3 gap-px overflow-hidden rounded-xl border transition-colors ${load ? "border-brand-200 bg-brand-200" : "border-border bg-border"}`}
        >
          {[
            { icon: "ruler" as const, label: "Floor area", value: load ? `${load.areaM2.toFixed(1)} m²` : "—" },
            {
              icon: "thermometer" as const,
              label: "Cooling needed",
              value: load ? `${kw.toFixed(1)} kW` : "—",
              sub: load ? `${(Math.round((load.watts * 3.412) / 100) * 100).toLocaleString("en-GB")} BTU/h` : room.measured ? "Enter size" : "Pick a size",
            },
            { icon: "snowflake" as const, label: "Suggested unit", value: units.length ? units.map((u) => `${u.toFixed(1)}kW`).join(" + ") : "—" },
          ].map((s) => (
            <div key={s.label} className={`px-3 py-3 sm:px-4 ${load ? "bg-brand-50" : "bg-slate-50"}`}>
              <span className="flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <Icon name={s.icon} className="size-3.5" /> {s.label}
              </span>
              <span className="mt-1 block font-display text-base font-semibold text-navy-900 tabular-nums sm:text-lg">{s.value}</span>
              {s.sub && <span className="block text-xs text-slate-600">{s.sub}</span>}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
