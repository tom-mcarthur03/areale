export const MAX_ROUND_SCORE = 1000;
export const SCORE_DECAY_RATE = 0.02;

export function scoreFromPercentageDifference(percentageDifference: number): number {
  if (!Number.isFinite(percentageDifference) || percentageDifference < 0) {
    throw new Error("Percentage difference must be a finite non-negative number.");
  }
  const score = Math.round(MAX_ROUND_SCORE * Math.exp(-SCORE_DECAY_RATE * percentageDifference));
  return Math.max(0, Math.min(MAX_ROUND_SCORE, score));
}
