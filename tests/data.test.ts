import { describe, expect, it } from "vitest";
import geometries from "@/public/data/geometries.v1.json";
import { countries } from "@/lib/countries";

describe("the frozen country dataset", () => {
  it("contains exactly 195 countries with unique ISO codes", () => {
    expect(countries).toHaveLength(195);
    expect(new Set(countries.map((country) => country.iso2)).size).toBe(195);
    expect(new Set(countries.map((country) => country.iso3)).size).toBe(195);
  });

  it("has positive areas, flags, geometries, and closest answers", () => {
    for (const country of countries) {
      expect(country.areaKm2, country.iso3).toBeGreaterThan(0);
      expect(country.flagCode, country.iso3).toMatch(/^[a-z]{2}$/);
      expect(geometries[country.geometryKey as keyof typeof geometries], country.iso3).toBeTruthy();
      expect(country.closestIso3.length, country.iso3).toBeGreaterThan(0);
      expect(country.closestIso3, country.iso3).not.toContain(country.iso3);
    }
  });

  it("uses the required Palestine mapping and Vatican supplement", () => {
    const palestine = countries.find((country) => country.iso3 === "PSE");
    const vatican = countries.find((country) => country.iso3 === "VAT");
    expect(palestine?.name).toBe("Palestine");
    expect(palestine?.sourceName).toBe("West Bank and Gaza");
    expect(vatican?.areaKm2).toBe(0.49);
    expect(vatican?.sourceYear).toBeNull();
  });
});
