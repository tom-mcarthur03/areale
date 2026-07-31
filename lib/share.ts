import type { VerifiedRound } from "@/lib/types";

export function scoreIndicator(score: number): string {
  if (score >= 900) return "🟩";
  if (score >= 700) return "🟨";
  if (score >= 400) return "🟧";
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
