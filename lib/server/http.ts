import { NextResponse } from "next/server";
import { countryByIso3 } from "@/lib/countries";
import type { DailySession, PublicCountry } from "@/lib/types";

export function publicCountry(iso3: string): PublicCountry {
  const country = countryByIso3.get(iso3);
  if (!country) throw new Error(`Country ${iso3} is unavailable.`);
  return {
    name: country.name,
    iso2: country.iso2,
    iso3: country.iso3,
    aliases: country.aliases,
    flagCode: country.flagCode,
  };
}

export function dailyResponseState(session: DailySession, rank?: number) {
  const complete = session.roundIndex >= session.targetCodes.length;
  return {
    mode: "daily" as const,
    date: session.date,
    nickname: session.nickname,
    roundIndex: session.roundIndex,
    target: complete ? null : publicCountry(session.targetCodes[session.roundIndex]),
    rounds: session.rounds,
    total: session.rounds.reduce((total, round) => total + round.score, 0),
    completed: complete,
    ...(rank ? { rank } : {}),
  };
}

export function apiError(error: unknown, status = 400): NextResponse {
  const message = error instanceof Error ? error.message : "Something went wrong.";
  console.error(error);
  return NextResponse.json({ error: message }, { status });
}
