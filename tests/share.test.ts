import { describe, expect, it } from "vitest";
import { SHARE_SCORE_BANDS, scoreIndicator } from "@/lib/share";

describe("share-result score bands", () => {
  it("uses thresholds calibrated to the 0.02 scoring curve", () => {
    expect(SHARE_SCORE_BANDS).toEqual({ excellent: 905, good: 741, fair: 497 });
    expect(scoreIndicator(905)).toBe("🟩");
    expect(scoreIndicator(904)).toBe("🟨");
    expect(scoreIndicator(741)).toBe("🟨");
    expect(scoreIndicator(740)).toBe("🟧");
    expect(scoreIndicator(497)).toBe("🟧");
    expect(scoreIndicator(496)).toBe("⬛");
  });
});
