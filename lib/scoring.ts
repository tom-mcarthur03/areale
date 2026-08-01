import { countryByIso3, requireCountry } from "@/lib/countries";
import { scoreFromPercentageDifference } from "@/lib/score-curve";
import type { Country, RoundResult } from "@/lib/types";

export const KM2_TO_MI2 = 0.3861021585424458;
export { MAX_ROUND_SCORE, SCORE_DECAY_RATE, scoreFromPercentageDifference } from "@/lib/score-curve";

export function km2ToMi2(areaKm2: number): number {
  return areaKm2 * KM2_TO_MI2;
}

export function percentageError(targetAreaKm2: number, guessAreaKm2: number): number {
  if (targetAreaKm2 <= 0 || guessAreaKm2 <= 0) {
    throw new Error("Areas must be positive numbers.");
  }
  return Math.abs(guessAreaKm2 - targetAreaKm2) / targetAreaKm2 * 100;
}

export function ordinaryScore(targetAreaKm2: number, guessAreaKm2: number): number {
  return scoreFromPercentageDifference(percentageError(targetAreaKm2, guessAreaKm2));
}

export function closestCountries(target: Country, pool: Country[]): Country[] {
  const eligible = pool.filter((candidate) => candidate.iso3 !== target.iso3);
  if (eligible.length === 0) throw new Error("At least one non-target country is required.");
  const minimum = Math.min(...eligible.map((candidate) => Math.abs(candidate.areaKm2 - target.areaKm2)));
  return eligible.filter((candidate) => Math.abs(candidate.areaKm2 - target.areaKm2) === minimum);
}

function summary(country: Country) {
  return {
    name: country.name,
    iso2: country.iso2,
    iso3: country.iso3,
    areaKm2: country.areaKm2,
  };
}

export function calculateRoundResult(targetIso3: string, guessIso3: string): RoundResult {
  if (targetIso3 === guessIso3) throw new Error("The target country cannot be selected as a guess.");
  const target = requireCountry(targetIso3);
  const guess = requireCountry(guessIso3);
  const differenceKm2 = Math.abs(guess.areaKm2 - target.areaKm2);
  const percentageDifference = percentageError(target.areaKm2, guess.areaKm2);
  const isClosestPossible = target.closestIso3.includes(guess.iso3);
  const score = isClosestPossible ? 1000 : ordinaryScore(target.areaKm2, guess.areaKm2);
  const closest = target.closestIso3.map((iso3) => {
    const candidate = countryByIso3.get(iso3);
    if (!candidate) throw new Error(`Precomputed closest country ${iso3} is missing.`);
    return {
      ...summary(candidate),
      differenceKm2: Math.abs(candidate.areaKm2 - target.areaKm2),
      percentageDifference: percentageError(target.areaKm2, candidate.areaKm2),
      theoreticalScore: 1000,
    };
  });

  return {
    target: summary(target),
    guess: summary(guess),
    differenceKm2,
    percentageDifference,
    direction: guess.areaKm2 === target.areaKm2 ? "equal" : guess.areaKm2 > target.areaKm2 ? "larger" : "smaller",
    score,
    isClosestPossible,
    closest,
  };
}
