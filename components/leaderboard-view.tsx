"use client";

import { useEffect, useMemo, useState } from "react";
import type { LeaderboardEntry } from "@/lib/types";

type LeaderboardResponse = {
  date: string;
  entries: LeaderboardEntry[];
  currentPlayer?: LeaderboardEntry;
  error?: string;
};

function dateValue(daysAgo: number): string {
  const date = new Date();
  date.setUTCHours(12, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() - daysAgo);
  return date.toISOString().slice(0, 10);
}

function dateLabel(value: string): string {
  if (value === dateValue(0)) return "Today";
  if (value === dateValue(1)) return "Yesterday";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    .format(new Date(`${value}T12:00:00Z`));
}

export function LeaderboardView() {
  const options = useMemo(() => Array.from({ length: 32 }, (_, index) => dateValue(index)), []);
  const [date, setDate] = useState(options[0]);
  const [data, setData] = useState<LeaderboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/leaderboard?date=${date}`)
      .then(async (response) => {
        const body = await response.json() as LeaderboardResponse;
        if (!response.ok) throw new Error(body.error ?? "Leaderboard unavailable.");
        return body;
      })
      .then((body) => { if (active) setData(body); })
      .catch((caught) => { if (active) setError(caught instanceof Error ? caught.message : "Leaderboard unavailable."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [date]);

  const ownIsVisible = data?.entries.some((entry) => entry.isCurrentPlayer);

  return (
    <section className="leaderboard-panel">
      <div className="leaderboard-toolbar">
        <div>
          <p className="eyebrow">UTC archive</p>
          <h2>{dateLabel(date)}</h2>
        </div>
        <label>
          <span className="sr-only">Leaderboard date</span>
          <select value={date} onChange={(event) => {
            setLoading(true);
            setError("");
            setDate(event.target.value);
          }}>
            {options.map((value) => <option key={value} value={value}>{dateLabel(value)}</option>)}
          </select>
        </label>
      </div>

      {loading && <div className="table-state" role="status">Loading the atlas ledger…</div>}
      {error && <div className="table-state error-message" role="alert">{error}</div>}
      {!loading && !error && data?.entries.length === 0 && (
        <div className="table-state"><strong>No scores retained.</strong><span>No verified top-ten snapshot is available for this date.</span></div>
      )}
      {!loading && !error && data && data.entries.length > 0 && (
        <div className="leaderboard-table-wrap">
          <table className="leaderboard-table">
            <thead><tr><th>Rank</th><th>Player</th><th>Score</th></tr></thead>
            <tbody>
              {data.entries.map((entry) => (
                <tr key={`${entry.rank}-${entry.nickname}`} className={`${entry.rank <= 10 ? "top-ten" : ""} ${entry.isCurrentPlayer ? "current-player" : ""}`}>
                  <td>{entry.rank <= 3 ? ["Ⅰ", "Ⅱ", "Ⅲ"][entry.rank - 1] : entry.rank}</td>
                  <th>{entry.nickname}{entry.isCurrentPlayer && <small>You</small>}</th>
                  <td>{entry.score.toLocaleString("en-GB")}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!loading && data?.currentPlayer && !ownIsVisible && (
        <div className="pinned-rank">
          <span>Your rank</span><strong>#{data.currentPlayer.rank}</strong><span>{data.currentPlayer.nickname}</span><strong>{data.currentPlayer.score.toLocaleString("en-GB")}</strong>
        </div>
      )}
      <p className="leaderboard-note">
        Today shows up to 1,000 verified attempts. Completed past days retain only their top ten. Ties go to the earlier finish.
      </p>
    </section>
  );
}
