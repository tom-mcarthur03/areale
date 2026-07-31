import type { Geometry } from "geojson";

export type Country = {
  name: string;
  iso2: string;
  iso3: string;
  worldBank: { code: string; sourceName: string } | null;
  region: string;
  subregion: string;
  aliases: string[];
  flagCode: string;
  geometryKey: string;
  facts: string[];
  areaKm2: number;
  sourceYear: number | null;
  sourceName: string;
  areaBand: number;
  microstate: boolean;
  closestIso3: string[];
};

export type PublicCountry = Pick<Country, "name" | "iso2" | "iso3" | "aliases" | "flagCode">;

export type GeometryIndex = Record<string, Geometry>;

export type RoundResult = {
  target: CountrySummary;
  guess: CountrySummary;
  differenceKm2: number;
  percentageDifference: number;
  direction: "larger" | "smaller" | "equal";
  score: number;
  isClosestPossible: boolean;
  closest: ClosestSummary[];
};

export type CountrySummary = Pick<Country, "name" | "iso2" | "iso3" | "areaKm2">;

export type ClosestSummary = CountrySummary & {
  differenceKm2: number;
  percentageDifference: number;
  theoreticalScore: number;
};

export type VerifiedRound = {
  targetIso3: string;
  guessIso3: string;
  score: number;
  result: RoundResult;
};

export type DailyGame = {
  id: string;
  date: string;
  targetCodes: string[];
  dataVersion: string;
  curationVersion: string;
  fallbackUsed: boolean;
};

export type DailySession = {
  version: 1;
  kind: "daily";
  gameId: string;
  date: string;
  playerHash: string;
  nickname: string;
  targetCodes: string[];
  roundIndex: number;
  rounds: VerifiedRound[];
  issuedAt: string;
};

export type EndlessSession = {
  version: 1;
  kind: "endless";
  targetIso3: string;
  answered: boolean;
  issuedAt: string;
};

export type LeaderboardEntry = {
  id?: string;
  rank: number;
  nickname: string;
  score: number;
  completedAt?: string;
  isCurrentPlayer?: boolean;
};

export type DailyClientState = {
  mode: "daily";
  date: string;
  nickname: string;
  roundIndex: number;
  target: PublicCountry | null;
  rounds: VerifiedRound[];
  total: number;
  completed: boolean;
  rank?: number;
};
