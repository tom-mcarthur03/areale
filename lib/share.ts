import { scoreFromPercentageDifference } from "@/lib/score-curve";
import type { VerifiedRound } from "@/lib/types";

// These thresholds match 5%, 15%, and 35% error on the 0.02 scoring curve.
export const SHARE_SCORE_BANDS = {
  excellent: scoreFromPercentageDifference(5),
  good: scoreFromPercentageDifference(15),
  fair: scoreFromPercentageDifference(35),
} as const;

export function scoreIndicator(score: number): string {
  if (score >= SHARE_SCORE_BANDS.excellent) return "🟩";
  if (score >= SHARE_SCORE_BANDS.good) return "🟨";
  if (score >= SHARE_SCORE_BANDS.fair) return "🟧";
  return "⬛";
}

export function buildShareText(date: string, total: number, rounds: VerifiedRound[], rank?: number): string {
  const formattedDate = new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T12:00:00Z`));
  return [
    `Areale — ${formattedDate}`,
    `${total.toLocaleString("en-GB")} points`,
    rounds.map((round) => scoreIndicator(round.score)).join(""),
    rank ? `Rank #${rank}` : "",
  ].filter(Boolean).join("\n");
}
