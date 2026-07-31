import { createHmac, randomUUID } from "node:crypto";
import { CURATION_VERSION, DATA_VERSION, countries } from "@/lib/countries";
import type { Country, DailyGame } from "@/lib/types";

export type DailyGenerationInput = {
  date: string;
  secret: string;
  pool?: Country[];
  recentTargetCodes?: string[];
  maxAttempts?: number;
};

function deterministicNumbers(secret: string, date: string, attempt: number, count: number): number[] {
  const output = [];
  let block = 0;
  while (output.length < count) {
    const digest = createHmac("sha256", secret)
      .update(`${date}:${attempt}:${block}`)
      .digest();
    for (let index = 0; index < digest.length && output.length < count; index += 4) {
      output.push(digest.readUInt32BE(index) / 0x1_0000_0000);
    }
    block += 1;
  }
  return output;
}

function shuffled<T>(input: T[], random: number[]): T[] {
  const output = [...input];
  let cursor = 0;
  for (let index = output.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random[cursor % random.length] * (index + 1));
    [output[index], output[swap]] = [output[swap], output[index]];
    cursor += 1;
  }
  return output;
}

export function satisfiesDailyConstraints(selection: Country[]): boolean {
  if (selection.length !== 5 || new Set(selection.map((country) => country.iso3)).size !== 5) return false;
  const bands = new Map<number, number>();
  const regions = new Set<string>();
  let microstates = 0;
  for (const country of selection) {
    bands.set(country.areaBand, (bands.get(country.areaBand) ?? 0) + 1);
    regions.add(country.region);
    if (country.microstate) microstates += 1;
  }
  return bands.size >= 3
    && Math.max(...bands.values()) <= 2
    && regions.size >= 3
    && microstates <= 1;
}

export function generateDailyGame({
  date,
  secret,
  pool = countries,
  recentTargetCodes = [],
  maxAttempts = 512,
}: DailyGenerationInput): DailyGame {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error("Daily date must be YYYY-MM-DD.");
  if (secret.length < 16) throw new Error("Daily generation secret must be at least 16 characters.");
  const recent = new Set(recentTargetCodes);
  const preferred = pool.filter((country) => !recent.has(country.iso3));
  const candidatePools = preferred.length >= 5 ? [preferred, pool] : [pool];

  let attempt = 0;
  for (const candidatePool of candidatePools) {
    for (; attempt < maxAttempts; attempt += 1) {
      const random = deterministicNumbers(secret, date, attempt, Math.max(64, candidatePool.length));
      const selection = shuffled(candidatePool, random).slice(0, 5);
      if (satisfiesDailyConstraints(selection)) {
        return {
          id: randomUUID(),
          date,
          targetCodes: selection.map((country) => country.iso3),
          dataVersion: DATA_VERSION,
          curationVersion: CURATION_VERSION,
          fallbackUsed: false,
        };
      }
    }
  }

  const random = deterministicNumbers(secret, date, maxAttempts + 1, Math.max(64, pool.length));
  const ordered = shuffled(pool, random);
  const selected: Country[] = [];
  for (const candidate of ordered) {
    const proposal = [...selected, candidate];
    const bandCount = proposal.filter((country) => country.areaBand === candidate.areaBand).length;
    const microstateCount = proposal.filter((country) => country.microstate).length;
    if (bandCount <= 2 && microstateCount <= 1) selected.push(candidate);
    if (selected.length === 5) break;
  }
  if (selected.length < 5) selected.push(...ordered.filter((country) => !selected.includes(country)).slice(0, 5 - selected.length));
  return {
    id: randomUUID(),
    date,
    targetCodes: selected.map((country) => country.iso3),
    dataVersion: DATA_VERSION,
    curationVersion: CURATION_VERSION,
    fallbackUsed: true,
  };
}

export function utcDate(date = new Date()): string {
  return date.toISOString().slice(0, 10);
}
