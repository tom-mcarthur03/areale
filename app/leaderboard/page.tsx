import type { Metadata } from "next";
import Link from "next/link";
import { LeaderboardView } from "@/components/leaderboard-view";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <div className="site-frame">
      <SiteHeader />
      <main className="content-main leaderboard-page">
        <header className="page-hero">
          <span className="compass" aria-hidden="true">✦</span>
          <p className="eyebrow">Global daily standings</p>
          <h1>Leaderboard</h1>
          <p>Five verified rounds. One anonymous attempt. A new atlas page every midnight UTC.</p>
        </header>
        <LeaderboardView />
        <Link className="button button-primary centered-action" href="/">Play today’s Daily</Link>
      </main>
      <SiteFooter />
    </div>
  );
}
