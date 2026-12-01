import { isIconName, type IconName } from "@/components/ui/icon";

/** "From" price label from minor units, e.g. 160000 GBP → "£1,600" (pence shown only when not whole). */
export function formatFrom(minor: number | null | undefined, currency = "GBP") {
  if (minor == null) return null;
  const value = minor / 100;
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
    minimumFractionDigits: Number.isInteger(value) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(value);
}

/** Service icons are free text in the CMS; unknown names fall back to a generic one. */
export const serviceIcon = (name: string | null | undefined): IconName => (isIconName(name) ? name : "snowflake");
