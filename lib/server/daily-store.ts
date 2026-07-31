import { randomUUID } from "node:crypto";
import { countries } from "@/lib/countries";
import { generateDailyGame } from "@/lib/daily";
import { getSupabase } from "@/lib/server/supabase";
import type { DailyGame, LeaderboardEntry, VerifiedRound } from "@/lib/types";

type StoredAttempt = {
  id: string;
  gameId: string;
  date: string;
  playerHash: string;
  nickname: string;
  score: number;
  rounds: VerifiedRound[];
  completedAt: string;
};

type MemoryDatabase = {
  games: Map<string, DailyGame>;
  attempts: StoredAttempt[];
  rateLimits: Map<string, { windowStart: number; count: number }>;
};

declare global {
  var __arealeMemoryDatabase: MemoryDatabase | undefined;
}

const memory: MemoryDatabase = globalThis.__arealeMemoryDatabase ?? {
  games: new Map(),
  attempts: [],
  rateLimits: new Map(),
};
globalThis.__arealeMemoryDatabase = memory;

function gameFromRow(row: Record<string, unknown>): DailyGame {
  return {
    id: String(row.id),
    date: String(row.game_date),
    targetCodes: row.target_codes as string[],
    dataVersion: String(row.data_version),
    curationVersion: String(row.curation_version),
    fallbackUsed: Boolean(row.fallback_used),
  };
}

function attemptFromRow(row: Record<string, unknown>): StoredAttempt {
  return {
    id: String(row.id),
    gameId: String(row.daily_game_id),
    date: String(row.game_date),
    playerHash: String(row.player_hash),
    nickname: String(row.nickname),
    score: Number(row.score),
    rounds: row.rounds as VerifiedRound[],
    completedAt: String(row.completed_at),
  };
}

export function rankAttempts(attempts: StoredAttempt[]): StoredAttempt[] {
  return [...attempts].sort(
    (left, right) => right.score - left.score
      || left.completedAt.localeCompare(right.completedAt)
      || left.id.localeCompare(right.id),
  );
}

export async function getOrCreateDailyGame(date: string, secret: string): Promise<DailyGame> {
  const supabase = getSupabase();
  if (!supabase) {
    const stored = memory.games.get(date);
    if (stored) return stored;
    const recentTargetCodes = [...memory.games.values()]
      .filter((game) => game.date < date)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, 2)
      .flatMap((game) => game.targetCodes);
    const generated = generateDailyGame({ date, secret, pool: countries, recentTargetCodes });
    memory.games.set(date, generated);
    if (generated.fallbackUsed) console.warn(`Areale Daily fallback used for ${date}.`);
    return generated;
  }

  const existing = await supabase.from("daily_games").select("*").eq("game_date", date).maybeSingle();
  if (existing.error) throw existing.error;
  if (existing.data) return gameFromRow(existing.data);

  const previous = await supabase
    .from("daily_games")
    .select("target_codes")
    .lt("game_date", date)
    .order("game_date", { ascending: false })
    .limit(2);
  if (previous.error) throw previous.error;
  const generated = generateDailyGame({
    date,
    secret,
    pool: countries,
    recentTargetCodes: (previous.data ?? []).flatMap((row) => row.target_codes as string[]),
  });
  const inserted = await supabase.from("daily_games").insert({
    id: generated.id,
    game_date: generated.date,
    target_codes: generated.targetCodes,
    data_version: generated.dataVersion,
    curation_version: generated.curationVersion,
    fallback_used: generated.fallbackUsed,
  }).select("*").single();
  if (!inserted.error) {
    if (generated.fallbackUsed) console.warn(`Areale Daily fallback used for ${date}.`);
    return gameFromRow(inserted.data);
  }
  if (inserted.error.code !== "23505") throw inserted.error;
  const raced = await supabase.from("daily_games").select("*").eq("game_date", date).single();
  if (raced.error) throw raced.error;
  return gameFromRow(raced.data);
}

export async function findAttempt(date: string, playerHash: string): Promise<StoredAttempt | null> {
  const supabase = getSupabase();
  if (!supabase) return memory.attempts.find((entry) => entry.date === date && entry.playerHash === playerHash) ?? null;
  const result = await supabase
    .from("daily_attempts")
    .select("*")
    .eq("game_date", date)
    .eq("player_hash", playerHash)
    .maybeSingle();
  if (result.error) throw result.error;
  return result.data ? attemptFromRow(result.data) : null;
}

export async function saveAttempt(input: Omit<StoredAttempt, "id" | "completedAt">): Promise<StoredAttempt> {
  const supabase = getSupabase();
  if (!supabase) {
    const existing = await findAttempt(input.date, input.playerHash);
    if (existing) return existing;
    const attempt = { ...input, id: randomUUID(), completedAt: new Date().toISOString() };
    memory.attempts.push(attempt);
    return attempt;
  }
  const inserted = await supabase.from("daily_attempts").insert({
    daily_game_id: input.gameId,
    game_date: input.date,
    player_hash: input.playerHash,
    nickname: input.nickname,
    score: input.score,
    rounds: input.rounds,
  }).select("*").single();
  if (!inserted.error) return attemptFromRow(inserted.data);
  if (inserted.error.code !== "23505") throw inserted.error;
  const existing = await findAttempt(input.date, input.playerHash);
  if (!existing) throw inserted.error;
  return existing;
}

export async function getAttemptRank(date: string, playerHash: string): Promise<number | undefined> {
  const supabase = getSupabase();
  if (!supabase) {
    const ordered = rankAttempts(memory.attempts.filter((attempt) => attempt.date === date));
    const index = ordered.findIndex((attempt) => attempt.playerHash === playerHash);
    return index >= 0 ? index + 1 : undefined;
  }
  const result = await supabase.rpc("get_areale_attempt_rank", {
    p_game_date: date,
    p_player_hash: playerHash,
  });
  if (result.error) throw result.error;
  return result.data ? Number(result.data) : undefined;
}

export async function getLeaderboard(
  date: string,
  currentPlayerHash?: string,
): Promise<{ entries: LeaderboardEntry[]; currentPlayer?: LeaderboardEntry }> {
  const today = new Date().toISOString().slice(0, 10);
  const supabase = getSupabase();
  if (!supabase) {
    const ordered = rankAttempts(memory.attempts.filter((attempt) => attempt.date === date));
    const limit = date === today ? 1000 : 10;
    const entries = ordered.slice(0, limit).map((attempt, index) => ({
      rank: index + 1,
      nickname: attempt.nickname,
      score: attempt.score,
      completedAt: attempt.completedAt,
      isCurrentPlayer: attempt.playerHash === currentPlayerHash,
    }));
    const ownIndex = currentPlayerHash ? ordered.findIndex((attempt) => attempt.playerHash === currentPlayerHash) : -1;
    return {
      entries,
      currentPlayer: ownIndex >= 0 ? {
        rank: ownIndex + 1,
        nickname: ordered[ownIndex].nickname,
        score: ordered[ownIndex].score,
        completedAt: ordered[ownIndex].completedAt,
        isCurrentPlayer: true,
      } : undefined,
    };
  }

  if (date < today) {
    const archived = await supabase
      .from("daily_top_ten_archive")
      .select("rank,nickname,score,completed_at")
      .eq("game_date", date)
      .order("rank");
    if (archived.error) throw archived.error;
    return {
      entries: (archived.data ?? []).map((row) => ({
        rank: Number(row.rank),
        nickname: String(row.nickname),
        score: Number(row.score),
        completedAt: String(row.completed_at),
      })),
    };
  }

  const result = await supabase
    .from("daily_attempts")
    .select("nickname,score,completed_at,player_hash")
    .eq("game_date", date)
    .order("score", { ascending: false })
    .order("completed_at", { ascending: true })
    .limit(1000);
  if (result.error) throw result.error;
  const entries = (result.data ?? []).map((row, index) => ({
    rank: index + 1,
    nickname: String(row.nickname),
    score: Number(row.score),
    completedAt: String(row.completed_at),
    isCurrentPlayer: String(row.player_hash) === currentPlayerHash,
  }));
  let currentPlayer = entries.find((entry) => entry.isCurrentPlayer);
  if (!currentPlayer && currentPlayerHash) {
    const attempt = await findAttempt(date, currentPlayerHash);
    const rank = await getAttemptRank(date, currentPlayerHash);
    if (attempt && rank) currentPlayer = { rank, nickname: attempt.nickname, score: attempt.score, completedAt: attempt.completedAt, isCurrentPlayer: true };
  }
  return { entries, currentPlayer };
}

export async function consumeRateLimit(key: string, limit = 30): Promise<boolean> {
  const supabase = getSupabase();
  if (supabase) {
    const result = await supabase.rpc("consume_areale_rate_limit", { p_key: key, p_limit: limit });
    if (result.error) throw result.error;
    return Boolean(result.data);
  }
  const now = Date.now();
  const entry = memory.rateLimits.get(key);
  if (!entry || now - entry.windowStart >= 60_000) {
    memory.rateLimits.set(key, { windowStart: now, count: 1 });
    return true;
  }
  entry.count += 1;
  return entry.count <= limit;
}
