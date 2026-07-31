import { describe, expect, it } from "vitest";
import { countries } from "@/lib/countries";
import { generateDailyGame, satisfiesDailyConstraints } from "@/lib/daily";

const secret = "a-long-deterministic-test-secret";

describe("Daily generation", () => {
  it("is deterministic for the same date and secret", () => {
    const first = generateDailyGame({ date: "2026-07-31", secret });
    const second = generateDailyGame({ date: "2026-07-31", secret });
    expect(second.targetCodes).toEqual(first.targetCodes);
  });

  it("creates five unique targets satisfying all curation constraints", () => {
    const game = generateDailyGame({ date: "2026-08-01", secret });
    const selected = game.targetCodes.map((code) => countries.find((country) => country.iso3 === code)!);
    expect(new Set(game.targetCodes).size).toBe(5);
    expect(satisfiesDailyConstraints(selected)).toBe(true);
  });

  it("avoids the previous two games where feasible", () => {
    const previous = generateDailyGame({ date: "2026-07-30", secret });
    const game = generateDailyGame({ date: "2026-07-31", secret, recentTargetCodes: previous.targetCodes });
    expect(game.targetCodes.some((code) => previous.targetCodes.includes(code))).toBe(false);
  });
});
