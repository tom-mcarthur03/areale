import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { utcDate } from "@/lib/daily";
import {
  DAILY_SESSION_COOKIE,
  PLAYER_COOKIE,
  hashPlayerIdentifier,
  serverSecret,
  sessionCookieOptions,
} from "@/lib/server/config";
import { consumeRateLimit, getAttemptRank, getOrCreateDailyGame, saveAttempt } from "@/lib/server/daily-store";
import { apiError, dailyResponseState } from "@/lib/server/http";
import { assertDailySessionTargets, signSession, submitVerifiedRound, verifiedTotal, verifySession } from "@/lib/session";
import type { DailySession } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const playerId = cookieStore.get(PLAYER_COOKIE)?.value;
    if (!playerId) return NextResponse.json({ error: "Start Daily mode first." }, { status: 401 });
    const playerHash = hashPlayerIdentifier(playerId);
    if (!await consumeRateLimit(`daily-guess:${playerHash}`, 20)) {
      return NextResponse.json({ error: "Too many requests. Try again in a minute." }, { status: 429 });
    }
    const token = cookieStore.get(DAILY_SESSION_COOKIE)?.value;
    const session = verifySession<DailySession>(token, serverSecret("SESSION_SIGNING_SECRET"));
    if (!session || session.kind !== "daily" || session.playerHash !== playerHash || session.date !== utcDate()) {
      return NextResponse.json({ error: "Your Daily session has expired. Return to the home screen." }, { status: 401 });
    }
    const game = await getOrCreateDailyGame(session.date, serverSecret("DAILY_GAME_SECRET"));
    assertDailySessionTargets(session, game);
    const body = await request.json();
    if (typeof body.guessIso3 !== "string") throw new Error("Select a valid country before submitting.");
    const updated = submitVerifiedRound(session, body.guessIso3.toUpperCase());
    let rank: number | undefined;
    if (updated.roundIndex === updated.targetCodes.length) {
      await saveAttempt({
        gameId: updated.gameId,
        date: updated.date,
        playerHash: updated.playerHash,
        nickname: updated.nickname,
        score: verifiedTotal(updated),
        rounds: updated.rounds,
      });
      rank = await getAttemptRank(updated.date, playerHash);
    }
    const response = NextResponse.json({
      ...dailyResponseState(updated, rank),
      result: updated.rounds.at(-1)?.result,
    });
    response.cookies.set(DAILY_SESSION_COOKIE, signSession(updated, serverSecret("SESSION_SIGNING_SECRET")), sessionCookieOptions);
    return response;
  } catch (error) {
    return apiError(error);
  }
}
