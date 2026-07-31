import { createHmac, timingSafeEqual } from "node:crypto";
import { calculateRoundResult } from "@/lib/scoring";
import type { DailyGame, DailySession, VerifiedRound } from "@/lib/types";

function encode(value: string | Buffer): string {
  return Buffer.from(value).toString("base64url");
}

export function signSession<T extends object>(payload: T, secret: string): string {
  const encodedPayload = encode(JSON.stringify(payload));
  const signature = createHmac("sha256", secret).update(encodedPayload).digest("base64url");
  return `${encodedPayload}.${signature}`;
}

export function verifySession<T>(token: string | undefined, secret: string): T | null {
  if (!token) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const expected = createHmac("sha256", secret).update(payload).digest();
  let received: Buffer;
  try {
    received = Buffer.from(signature, "base64url");
  } catch {
    return null;
  }
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  try {
    return JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as T;
  } catch {
    return null;
  }
}

export function createDailySession(
  game: DailyGame,
  playerHash: string,
  nickname: string,
): DailySession {
  return {
    version: 1,
    kind: "daily",
    gameId: game.id,
    date: game.date,
    playerHash,
    nickname,
    targetCodes: [...game.targetCodes],
    roundIndex: 0,
    rounds: [],
    issuedAt: new Date().toISOString(),
  };
}

export function assertDailySessionTargets(session: DailySession, game: DailyGame): void {
  if (
    session.kind !== "daily"
    || session.version !== 1
    || session.gameId !== game.id
    || session.date !== game.date
    || session.targetCodes.length !== game.targetCodes.length
    || session.targetCodes.some((code, index) => code !== game.targetCodes[index])
  ) {
    throw new Error("Daily session does not match the stored game.");
  }
}

export function submitVerifiedRound(session: DailySession, guessIso3: string): DailySession {
  if (session.roundIndex < 0 || session.roundIndex >= session.targetCodes.length) {
    throw new Error("This Daily attempt is already complete.");
  }
  const targetIso3 = session.targetCodes[session.roundIndex];
  const result = calculateRoundResult(targetIso3, guessIso3);
  const round: VerifiedRound = { targetIso3, guessIso3, score: result.score, result };
  return {
    ...session,
    roundIndex: session.roundIndex + 1,
    rounds: [...session.rounds, round],
  };
}

export function verifiedTotal(session: DailySession): number {
  if (session.rounds.length !== session.targetCodes.length) {
    throw new Error("A Daily total requires all five verified rounds.");
  }
  return Math.max(0, Math.min(5000, session.rounds.reduce((total, round) => total + round.score, 0)));
}
