import { randomInt } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { countries } from "@/lib/countries";
import { ENDLESS_SESSION_COOKIE, serverSecret, sessionCookieOptions } from "@/lib/server/config";
import { apiError, publicCountry } from "@/lib/server/http";
import { signSession, verifySession } from "@/lib/session";
import type { EndlessSession } from "@/lib/types";

export const runtime = "nodejs";

export async function POST() {
  try {
    const cookieStore = await cookies();
    const previous = verifySession<EndlessSession>(
      cookieStore.get(ENDLESS_SESSION_COOKIE)?.value,
      serverSecret("SESSION_SIGNING_SECRET"),
    );
    if (previous?.kind === "endless" && !previous.answered) {
      return NextResponse.json({ target: publicCountry(previous.targetIso3) });
    }
    const eligible = countries.filter((country) => country.iso3 !== previous?.targetIso3);
    const target = eligible[randomInt(eligible.length)];
    const session: EndlessSession = {
      version: 1,
      kind: "endless",
      targetIso3: target.iso3,
      answered: false,
      issuedAt: new Date().toISOString(),
    };
    const response = NextResponse.json({ target: publicCountry(target.iso3) });
    response.cookies.set(ENDLESS_SESSION_COOKIE, signSession(session, serverSecret("SESSION_SIGNING_SECRET")), sessionCookieOptions);
    return response;
  } catch (error) {
    return apiError(error);
  }
}
