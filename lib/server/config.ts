import { createHash, randomUUID } from "node:crypto";

export const PLAYER_COOKIE = "areale_player";
export const DAILY_SESSION_COOKIE = "areale_daily_session";
export const ENDLESS_SESSION_COOKIE = "areale_endless_session";

export function serverSecret(name: "DAILY_GAME_SECRET" | "SESSION_SIGNING_SECRET" | "PLAYER_HASH_SECRET"): string {
  const value = process.env[name];
  if (value && value.length >= 16) return value;
  if (process.env.NODE_ENV !== "production") return `areale-local-development-${name.toLowerCase()}-only`;
  throw new Error(`${name} is missing or shorter than 16 characters.`);
}

export function hashPlayerIdentifier(identifier: string): string {
  return createHash("sha256")
    .update(`${serverSecret("PLAYER_HASH_SECRET")}:${identifier}`)
    .digest("hex");
}

export function newPlayerIdentifier(): string {
  return randomUUID();
}

export const secureCookie = process.env.NODE_ENV === "production";

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: secureCookie,
  path: "/",
  maxAge: 60 * 60 * 24 * 40,
};
