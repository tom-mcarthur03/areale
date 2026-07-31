import { describe, expect, it } from "vitest";
import { generateDailyGame } from "@/lib/daily";
import {
  assertDailySessionTargets,
  createDailySession,
  signSession,
  submitVerifiedRound,
  verifySession,
} from "@/lib/session";
import type { DailySession } from "@/lib/types";

const gameSecret = "daily-game-test-secret-value";
const signingSecret = "session-signing-test-secret-value";

describe("server-authoritative sessions", () => {
  it("rejects altered target order", () => {
    const game = generateDailyGame({ date: "2026-07-31", secret: gameSecret });
    const session = createDailySession(game, "a".repeat(64), "Atlas");
    const altered = { ...session, targetCodes: [...session.targetCodes].reverse() };
    expect(() => assertDailySessionTargets(altered, game)).toThrow(/does not match/);
  });

  it("rejects a target as its own guess and unknown guesses", () => {
    const game = generateDailyGame({ date: "2026-07-31", secret: gameSecret });
    const session = createDailySession(game, "a".repeat(64), "Atlas");
    expect(() => submitVerifiedRound(session, session.targetCodes[0])).toThrow(/cannot be selected/);
    expect(() => submitVerifiedRound(session, "ZZZ")).toThrow(/Unknown country/);
  });

  it("detects token tampering and resumes verified progress", () => {
    const game = generateDailyGame({ date: "2026-07-31", secret: gameSecret });
    const session = createDailySession(game, "a".repeat(64), "Atlas");
    const guess = game.targetCodes[0] === "FRA" ? "DEU" : "FRA";
    const progressed = submitVerifiedRound(session, guess);
    const token = signSession(progressed, signingSecret);
    expect(verifySession<DailySession>(token, signingSecret)?.roundIndex).toBe(1);
    expect(verifySession<DailySession>(`${token.slice(0, -1)}x`, signingSecret)).toBeNull();
  });

  it("calculates scores itself rather than accepting a forged total", () => {
    const game = generateDailyGame({ date: "2026-07-31", secret: gameSecret });
    const session = createDailySession(game, "a".repeat(64), "Atlas");
    const guess = game.targetCodes[0] === "USA" ? "CAN" : "USA";
    const progressed = submitVerifiedRound(session, guess);
    expect(progressed.rounds[0].score).toBe(progressed.rounds[0].result.score);
    expect(progressed.rounds[0].score).toBeLessThanOrEqual(1000);
  });
});
