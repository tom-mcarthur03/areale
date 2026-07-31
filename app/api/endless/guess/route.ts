import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { calculateRoundResult } from "@/lib/scoring";
import { ENDLESS_SESSION_COOKIE, serverSecret, sessionCookieOptions } from "@/lib/server/config";
import { apiError } from "@/lib/server/http";
import { signSession, verifySession } from "@/lib/session";
import type { EndlessSession } from "@/lib/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const session = verifySession<EndlessSession>(
      cookieStore.get(ENDLESS_SESSION_COOKIE)?.value,
      serverSecret("SESSION_SIGNING_SECRET"),
    );
    if (!session || session.kind !== "endless") {
      return NextResponse.json({ error: "Start Endless mode first." }, { status: 401 });
    }
    if (session.answered) throw new Error("This round has already been answered.");
    const body = await request.json();
    if (typeof body.guessIso3 !== "string") throw new Error("Select a valid country before submitting.");
    const result = calculateRoundResult(session.targetIso3, body.guessIso3.toUpperCase());
    const answered: EndlessSession = { ...session, answered: true };
    const response = NextResponse.json({ result });
    response.cookies.set(ENDLESS_SESSION_COOKIE, signSession(answered, serverSecret("SESSION_SIGNING_SECRET")), sessionCookieOptions);
    return response;
  } catch (error) {
    return apiError(error);
  }
}
