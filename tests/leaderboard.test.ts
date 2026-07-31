import { describe, expect, it } from "vitest";
import { rankAttempts } from "@/lib/server/daily-store";

describe("leaderboard ordering", () => {
  it("sorts higher scores first and breaks ties by earlier completion", () => {
    const attempts = [
      { id: "b", score: 4200, completedAt: "2026-07-31T12:01:00Z" },
      { id: "c", score: 4300, completedAt: "2026-07-31T12:02:00Z" },
      { id: "a", score: 4200, completedAt: "2026-07-31T12:00:00Z" },
    ];
    expect(rankAttempts(attempts as never).map((attempt) => attempt.id)).toEqual(["c", "a", "b"]);
  });
});
