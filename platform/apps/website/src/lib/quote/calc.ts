/**
 * Instant quote maths. The formula lives in @nxtgen/shared-types (vendored in nxtgen-api) and is the
 * SAME code the API uses to price the quotation, so the figure a visitor sees is the figure stored.
 * Rates come from the admin portal (Quote estimator); `@/config/pricing` is the offline fallback.
 */
import {
  calculateEstimate as calc,
  roomLoadWatts as load,
  sizeUnits as units,
  formatGBP,
  formatRange,
  toMetres,
  fromMetres,
  type Estimate,
  type EstimateInput,
  type LengthUnit,
} from "@nxtgen/landing-page-contract";
import { fallbackPricing, type PricingData, type UnitSizeKw, type UnitType } from "@/config/pricing";

export type { Estimate, EstimateInput, LengthUnit };
export { formatGBP, formatRange, toMetres, fromMetres };

export const calculateEstimate = (input: EstimateInput, P: PricingData = fallbackPricing): Estimate => calc(P, input);

export const roomLoadWatts = (room: NonNullable<EstimateInput["rooms"]>[number], unit: LengthUnit, P: PricingData = fallbackPricing) =>
  load(P, room, unit);

export const sizeUnits = (loadKw: number, unitType: UnitType, P: PricingData = fallbackPricing): UnitSizeKw[] =>
  units(P, loadKw, unitType) as UnitSizeKw[];
