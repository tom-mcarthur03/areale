import { describe, expect, it } from "vitest";
import { countries, requireCountry } from "@/lib/countries";
import {
  KM2_TO_MI2,
  SCORE_DECAY_RATE,
  calculateRoundResult,
  closestCountries,
  km2ToMi2,
  ordinaryScore,
  percentageError,
} from "@/lib/scoring";
import type { Country } from "@/lib/types";

describe("scoring", () => {
  it("implements the specified exponential curve", () => {
    expect(SCORE_DECAY_RATE).toBe(0.02);
    expect(percentageError(100, 110)).toBeCloseTo(10);
    expect(ordinaryScore(100, 100)).toBe(1000);
    expect(ordinaryScore(100, 110)).toBe(819);
    expect(ordinaryScore(100, 200)).toBe(135);
    expect(ordinaryScore(3, 4)).toBe(513);
  });

  it("awards 1,000 when the precomputed best answer is guessed", () => {
    const target = requireCountry("PSE");
    const result = calculateRoundResult(target.iso3, target.closestIso3[0]);
    expect(result.isClosestPossible).toBe(true);
    expect(result.score).toBe(1000);
  });

  it("accepts every country tied for the smallest absolute difference", () => {
    const template = countries[0];
    const make = (iso3: string, areaKm2: number): Country => ({ ...template, iso3, areaKm2 });
    const target = make("AAA", 100);
    const tied = closestCountries(target, [target, make("BBB", 90), make("CCC", 110), make("DDD", 150)]);
    expect(tied.map((country) => country.iso3)).toEqual(["BBB", "CCC"]);
  });

  it("excludes the target and converts square kilometres precisely", () => {
    const target = requireCountry("GBR");
    expect(closestCountries(target, countries).some((country) => country.iso3 === target.iso3)).toBe(false);
    expect(km2ToMi2(1)).toBe(KM2_TO_MI2);
    expect(Math.round(km2ToMi2(1000))).toBe(386);
  });
});
