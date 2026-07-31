import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { utcDate } from "@/lib/daily";
import { PLAYER_COOKIE, hashPlayerIdentifier } from "@/lib/server/config";
import { getLeaderboard } from "@/lib/server/daily-store";
import { apiError } from "@/lib/server/http";

export const runtime = "nodejs";

function isAllowedDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const today = new Date(`${utcDate()}T00:00:00Z`).getTime();
  const selected = new Date(`${value}T00:00:00Z`).getTime();
  const ageDays = Math.floor((today - selected) / 86_400_000);
  return ageDays >= 0 && ageDays <= 31;
}

export async function GET(request: Request) {
  try {
    const url = new URL(request.url);
    const date = url.searchParams.get("date") ?? utcDate();
    if (!isAllowedDate(date)) throw new Error("Leaderboard date must be within the previous 31 UTC days.");
    const cookieStore = await cookies();
    const playerId = cookieStore.get(PLAYER_COOKIE)?.value;
    const result = await getLeaderboard(date, playerId ? hashPlayerIdentifier(playerId) : undefined);
    return NextResponse.json({ date, ...result });
  } catch (error) {
    return apiError(error);
  }
}
