"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { buildShareText } from "@/lib/share";
import type { DailyClientState, PublicCountry, RoundResult } from "@/lib/types";
import { formatArea, formatMiles, formatPercentage } from "@/lib/format";
import { ComparisonMap } from "@/components/comparison-map";
import { CountryCombobox } from "@/components/country-combobox";
import { Flag } from "@/components/flag";
import { HowToPlay } from "@/components/how-to-play";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

type Screen = "landing" | "question" | "result" | "final";
type Mode = "daily" | "endless";

async function requestJson<T>(url: string, body?: object): Promise<T> {
  const response = await fetch(url, {
    method: body ? "POST" : "GET",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? "Something went wrong.");
  return data as T;
}

export function GameApp() {
  const [screen, setScreen] = useState<Screen>("landing");
  const [mode, setMode] = useState<Mode>("daily");
  const [nickname, setNickname] = useState("");
  const [target, setTarget] = useState<PublicCountry | null>(null);
  const [selected, setSelected] = useState<PublicCountry | null>(null);
  const [daily, setDaily] = useState<DailyClientState | null>(null);
  const [result, setResult] = useState<RoundResult | null>(null);
  const [comparisonView, setComparisonView] = useState<"side" | "overlay">("side");
  const [showBest, setShowBest] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [shareStatus, setShareStatus] = useState("");
  const [countriesPlayed, setCountriesPlayed] = useState(0);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (!active) return;
      setNickname(localStorage.getItem("areale_nickname") ?? "");
      setCountriesPlayed(Number(localStorage.getItem("areale_countries_played") ?? 0));
      if (new URLSearchParams(window.location.search).get("help") === "true") setHelpOpen(true);
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "auto" });
  }, [screen]);

  const startDaily = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const state = await requestJson<DailyClientState>("/api/daily/start", { nickname });
      localStorage.setItem("areale_nickname", state.nickname);
      setNickname(state.nickname);
      setMode("daily");
      setDaily(state);
      setTarget(state.target);
      setResult(null);
      setScreen(state.completed ? "final" : "question");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Daily mode could not start.");
    } finally {
      setBusy(false);
    }
  }, [nickname]);

  const startEndless = useCallback(async () => {
    setBusy(true);
    setError("");
    try {
      const state = await requestJson<{ target: PublicCountry }>("/api/endless/start", {});
      setMode("endless");
      setTarget(state.target);
      setSelected(null);
      setResult(null);
      setShowBest(false);
      setComparisonView("side");
      setScreen("question");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Endless mode could not start.");
    } finally {
      setBusy(false);
    }
  }, []);

  async function submitGuess() {
    if (!selected || !target) return;
    setBusy(true);
    setError("");
    try {
      if (mode === "daily") {
        const state = await requestJson<DailyClientState & { result: RoundResult }>("/api/daily/guess", {
          guessIso3: selected.iso3,
        });
        setDaily(state);
        setTarget(state.target);
        setResult(state.result);
      } else {
        const state = await requestJson<{ result: RoundResult }>("/api/endless/guess", {
          guessIso3: selected.iso3,
        });
        setResult(state.result);
        const played = countriesPlayed + 1;
        setCountriesPlayed(played);
        localStorage.setItem("areale_countries_played", String(played));
      }
      setSelected(null);
      setShowBest(false);
      setComparisonView("side");
      setScreen("result");
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Your guess could not be submitted.");
    } finally {
      setBusy(false);
    }
  }

  async function nextRound() {
    if (mode === "daily") {
      setResult(null);
      setScreen(daily?.completed ? "final" : "question");
    } else {
      await startEndless();
    }
  }

  async function shareDaily() {
    if (!daily) return;
    const text = buildShareText(daily.date, daily.total, daily.rounds, daily.rank);
    try {
      const usedNativeShare = typeof navigator.share === "function";
      if (usedNativeShare) await navigator.share({ text });
      else await navigator.clipboard.writeText(text);
      setShareStatus(usedNativeShare ? "Shared." : "Copied to clipboard.");
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      setShareStatus("Sharing was unavailable. Copy the score from this page instead.");
    }
  }

  const lastRoundScore = daily?.rounds.at(-1)?.score;
  const todayLabel = useMemo(() => daily ? new Intl.DateTimeFormat("en-GB", {
    day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
  }).format(new Date(`${daily.date}T12:00:00Z`)) : "", [daily]);

  return (
    <div className="site-frame">
      <SiteHeader onHelp={() => setHelpOpen(true)} />
      <main className="game-main">
        {screen === "landing" && (
          <section className="landing" aria-labelledby="home-title">
            <div className="hero-copy">
              <span className="compass" aria-hidden="true">✦</span>
              <p className="eyebrow">A daily geography game</p>
              <h1 id="home-title">AREALE</h1>
              <p className="tagline">Come and &apos;ave a go if you think you&apos;re &apos;ard enough</p>
              <div className="ornament" aria-hidden="true"><span>✦</span></div>
            </div>

            <div className="mode-grid">
              <article className="mode-card daily-card">
                <span className="mode-icon" aria-hidden="true">☼</span>
                <p className="eyebrow">Today’s challenge</p>
                <h2>Daily</h2>
                <p>Five countries. One ranked attempt. The same challenge for everyone.</p>
                <ul className="mode-details">
                  <li>Global daily leaderboard</li>
                  <li>Resets at 00:00 UTC</li>
                </ul>
                <label className="nickname-label" htmlFor="nickname">Nickname</label>
                <input
                  id="nickname"
                  className="nickname-input"
                  value={nickname}
                  maxLength={20}
                  autoComplete="nickname"
                  placeholder="Enter your nickname…"
                  onChange={(event) => setNickname(event.target.value)}
                />
                <small>Used only on the leaderboard. Duplicates are allowed.</small>
                <button
                  className="button button-green button-wide"
                  type="button"
                  onClick={startDaily}
                  disabled={busy || [...nickname.trim()].length < 2}
                >{busy ? "Preparing today…" : "Play Daily"}<span aria-hidden="true">→</span></button>
              </article>

              <article className="mode-card endless-card">
                <span className="mode-icon endless-icon" aria-hidden="true">∞</span>
                <p className="eyebrow">Practice your instincts</p>
                <h2>Endless</h2>
                <p>One country after another, for as long as you like.</p>
                <ul className="mode-details">
                  <li>One score per round</li>
                  <li>No leaderboard or total</li>
                </ul>
                <div className="endless-spacer" />
                <button className="button button-blue button-wide" type="button" onClick={startEndless} disabled={busy}>
                  {busy ? "Choosing a country…" : "Play Endless"}<span aria-hidden="true">→</span>
                </button>
              </article>
            </div>
            <p className="error-message" role="alert">{error}</p>
            <div className="home-links">
              <button type="button" onClick={() => setHelpOpen(true)}>How to play</button>
              <Link href="/leaderboard">View leaderboard</Link>
              <Link href="/about">About &amp; data sources</Link>
            </div>
          </section>
        )}

        {screen === "question" && target && (
          <section className="question-screen" aria-labelledby="question-title">
            <div className="progress-row">
              <span className={`mode-pill ${mode}`}>{mode === "daily" ? `Daily · ${(daily?.roundIndex ?? 0) + 1} of 5` : "∞ Endless"}</span>
              <button className="text-button" type="button" onClick={() => setScreen("landing")}>Exit game</button>
            </div>
            <article className="target-card">
              <p className="eyebrow">Target country</p>
              <Flag code={target.iso2} name={target.name} className="target-flag" />
              <h1>{target.name}</h1>
              <p>Land area hidden until you submit</p>
            </article>
            <div className="question-copy">
              <p className="round-kicker">Choose carefully</p>
              <h2 id="question-title">Which country is closest in land area?</h2>
              <p>Search by country name or code. The target cannot be selected.</p>
            </div>
            <div className="guess-panel">
              <CountryCombobox key={`${target.iso3}-${daily?.roundIndex ?? countriesPlayed}`} targetIso3={target.iso3} onSelect={setSelected} disabled={busy} />
              <button className="button button-primary submit-guess" type="button" disabled={!selected || busy} onClick={submitGuess}>
                {busy ? "Checking…" : "Submit guess"}
              </button>
            </div>
            <p className="error-message" role="alert">{error}</p>
            <div className="score-strip">
              {mode === "daily" ? (
                <>
                  <div><span>Last round</span><strong>{lastRoundScore ?? "—"}</strong></div>
                  <i aria-hidden="true" />
                  <div><span>Running total</span><strong>{daily?.total.toLocaleString("en-GB") ?? 0}</strong></div>
                </>
              ) : (
                <div><span>Countries played</span><strong>{countriesPlayed}</strong></div>
              )}
            </div>
          </section>
        )}

        {screen === "result" && result && (
          <section className="result-screen" aria-labelledby="result-title">
            <div className="progress-row">
              <span className={`mode-pill ${mode}`}>{mode === "daily" ? `Daily · ${daily?.roundIndex} of 5` : "∞ Endless"}</span>
              <span className="result-pair"><Flag code={result.target.iso2} name={result.target.name} /> {result.target.name} <span>vs</span> <Flag code={result.guess.iso2} name={result.guess.name} /> {result.guess.name}</span>
            </div>
            <header className={result.isClosestPossible ? "score-hero perfect" : "score-hero"}>
              <p className="eyebrow">{result.isClosestPossible ? "Closest possible" : "Round score"}</p>
              <h1 id="result-title">{result.score.toLocaleString("en-GB")}</h1>
              <p className="points-label">points</p>
              <p className="score-summary">
                Your guess was <strong>{formatPercentage(result.percentageDifference)}%</strong> {result.direction === "equal" ? "the same size" : result.direction}.
              </p>
            </header>

            <div className="area-table-wrap">
              <table className="area-table">
                <thead><tr><th>Country</th><th>Land area (km²)</th><th>Land area (mi²)</th></tr></thead>
                <tbody>
                  {[result.target, result.guess].map((country) => (
                    <tr key={country.iso3}>
                      <th><Flag code={country.iso2} name={country.name} /> {country.name}</th>
                      <td>{formatArea(country.areaKm2)}</td>
                      <td>{formatMiles(country.areaKm2)}</td>
                    </tr>
                  ))}
                  <tr className="difference-row"><th>Absolute difference</th><td>{formatArea(result.differenceKm2)}</td><td>{formatMiles(result.differenceKm2)}</td></tr>
                </tbody>
              </table>
            </div>

            <section className="comparison-card" aria-labelledby="comparison-title">
              <div className="section-heading-row">
                <div><p className="eyebrow">Equal-area view</p><h2 id="comparison-title">Shape comparison</h2></div>
                <div className="segmented" role="tablist" aria-label="Comparison style">
                  <button type="button" role="tab" aria-selected={comparisonView === "side"} onClick={() => setComparisonView("side")}>Side by side</button>
                  <button type="button" role="tab" aria-selected={comparisonView === "overlay"} onClick={() => setComparisonView("overlay")}>Overlay</button>
                </div>
              </div>
              <p className="same-scale-note">Shown at the same scale in an Equal Earth projection.</p>
              <ComparisonMap
                target={result.target}
                guess={result.guess}
                best={showBest ? result.closest[0] : undefined}
                view={comparisonView}
              />
            </section>

            <aside className="closest-card">
              <span className="closest-star" aria-hidden="true">✦</span>
              <div>
                <p className="eyebrow">Closest possible answer</p>
                <h2>{result.closest.map((country) => country.name).join(" or ")}</h2>
                <p>
                  {formatArea(result.closest[0].areaKm2)} km² · {formatPercentage(result.closest[0].percentageDifference)}% difference · 1,000 points
                </p>
              </div>
              <button className="button button-outline" type="button" onClick={() => setShowBest((visible) => !visible)}>
                {showBest ? "Hide best answer" : "Show on comparison"}
              </button>
            </aside>

            <button className="button button-primary next-button" type="button" onClick={nextRound} disabled={busy}>
              {mode === "endless" ? "Another country" : daily?.completed ? "See final score" : "Next country"}<span aria-hidden="true">→</span>
            </button>
          </section>
        )}

        {screen === "final" && daily && (
          <section className="final-screen" aria-labelledby="final-title">
            <p className="eyebrow">Daily complete · {todayLabel}</p>
            <div className="laurels" aria-hidden="true"><span>❧</span><span>❧</span></div>
            <h1 id="final-title">{daily.total.toLocaleString("en-GB")}</h1>
            <p className="points-label">points out of 5,000</p>
            <p className="rank-line">{daily.rank ? `Ranked #${daily.rank} today` : "Your verified score is recorded"}</p>

            <section className="round-breakdown" aria-labelledby="breakdown-title">
              <div className="section-heading-row"><h2 id="breakdown-title">Your five rounds</h2><span>Total {daily.total.toLocaleString("en-GB")}</span></div>
              <ol>
                {daily.rounds.map((round, index) => (
                  <li key={`${round.targetIso3}-${index}`}>
                    <span className="round-number">{index + 1}</span>
                    <span className="round-flags"><Flag code={round.result.target.iso2} name={round.result.target.name} /> <Flag code={round.result.guess.iso2} name={round.result.guess.name} /></span>
                    <span><strong>{round.result.target.name}</strong><small>Guessed {round.result.guess.name}</small></span>
                    <strong className="round-score">{round.score.toLocaleString("en-GB")}</strong>
                  </li>
                ))}
              </ol>
            </section>

            <div className="final-actions">
              <button className="button button-outline" type="button" onClick={shareDaily}>Share result</button>
              <Link className="button button-outline" href="/leaderboard">View leaderboard</Link>
              <button className="button button-blue" type="button" onClick={startEndless}>∞ Play Endless</button>
            </div>
            <p className="share-status" role="status">{shareStatus}</p>
          </section>
        )}
      </main>
      <SiteFooter />
      <HowToPlay open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
}
