"use client";

import Link from "next/link";

type SiteHeaderProps = { onHelp?: () => void };

export function SiteHeader({ onHelp }: SiteHeaderProps) {
  return (
    <header className="site-header">
      <Link className="wordmark" href="/" aria-label="Areale home">AREALE</Link>
      <nav aria-label="Main navigation">
        {onHelp ? (
          <button className="nav-link" type="button" onClick={onHelp}>How to play</button>
        ) : (
          <Link className="nav-link" href="/?help=true">How to play</Link>
        )}
        <Link className="nav-link" href="/leaderboard">Leaderboard</Link>
        <Link className="nav-link" href="/about">About / data</Link>
      </nav>
      <span className="header-mark" aria-hidden="true">✦</span>
    </header>
  );
}
