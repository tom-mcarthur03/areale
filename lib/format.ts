import { km2ToMi2 } from "@/lib/scoring";

const wholeNumber = new Intl.NumberFormat("en-GB", { maximumFractionDigits: 0 });

export function formatArea(area: number): string {
  return area < 1 ? area.toLocaleString("en-GB", { maximumFractionDigits: 2 }) : wholeNumber.format(Math.round(area));
}

export function formatMiles(areaKm2: number): string {
  return formatArea(km2ToMi2(areaKm2));
}

export function formatPercentage(value: number): string {
  return value.toLocaleString("en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
