import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { utcDate } from "@/lib/daily";
import { validateNickname } from "@/lib/nickname";
import {
  DAILY_SESSION_COOKIE,
  PLAYER_COOKIE,
  hashPlayerIdentifier,
  newPlayerIdentifier,
  serverSecret,
  sessionCookieOptions,
} from "@/lib/server/config";
import { consumeRateLimit, findAttempt, getAttemptRank, getOrCreateDailyGame } from "@/lib/server/daily-store";
import { apiError, dailyResponseState } from "@/lib/server/http";
import { assertDailySessionTargets, createDailySession, signSession, verifySession } from "@/lib/session";
import type { DailySession } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const nickname = validateNickname(body.nickname);
    const cookieStore = await cookies();
    const playerId = cookieStore.get(PLAYER_COOKIE)?.value ?? newPlayerIdentifier();
    const playerHash = hashPlayerIdentifier(playerId);
    if (!await consumeRateLimit(`daily-start:${playerHash}`, 12)) {
      return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
    }
    const date = utcDate();
    const game = await getOrCreateDailyGame(date, serverSecret("DAILY_GAME_SECRET"));
    const completedAttempt = await findAttempt(date, playerHash);
    let session: DailySession;
    let rank: number | undefined;
    if (completedAttempt) {
      session = {
        ...createDailySession(game, playerHash, completedAttempt.nickname),
        roundIndex: game.targetCodes.length,
        rounds: completedAttempt.rounds,
      };
      rank = await getAttemptRank(date, playerHash);
    } else {
      const resumed = verifySession<DailySession>(
        cookieStore.get(DAILY_SESSION_COOKIE)?.value,
        serverSecret("SESSION_SIGNING_SECRET"),
      );
      if (resumed && resumed.playerHash === playerHash && resumed.date === date) {
        assertDailySessionTargets(resumed, game);
        session = resumed;
      } else {
        session = createDailySession(game, playerHash, nickname);
      }
    }
    const response = NextResponse.json(dailyResponseState(session, rank));
    response.cookies.set(PLAYER_COOKIE, playerId, { ...sessionCookieOptions, maxAge: 60 * 60 * 24 * 365 });
    response.cookies.set(DAILY_SESSION_COOKIE, signSession(session, serverSecret("SESSION_SIGNING_SECRET")), sessionCookieOptions);
    return response;
  } catch (error) {
    return apiError(error);
  }
}
