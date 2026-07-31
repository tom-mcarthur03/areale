import type { Metadata } from "next";
import Link from "next/link";
import report from "@/data/processed/validation-report.v1.json";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

export const metadata: Metadata = { title: "About & data sources" };

export default function AboutPage() {
  return (
    <div className="site-frame">
      <SiteHeader />
      <main className="content-main about-page">
        <header className="page-hero">
          <span className="compass" aria-hidden="true">✦</span>
          <p className="eyebrow">Behind the game</p>
          <h1>About Areale</h1>
          <p>A country-size guessing game built on fixed public data and a fair, transparent scoring rule.</p>
        </header>

        <div className="about-grid">
          <article className="prose-card">
            <p className="eyebrow">The idea</p>
            <h2>Geography by instinct</h2>
            <p>Areale asks you to find the other country whose land area is closest to a target. The closer you get, the more points you earn; the mathematically closest possible answer receives exactly 1,000.</p>
            <p>Daily gives everyone the same five countries in the same order. Endless lets you practise one country at a time without a cumulative score.</p>
          </article>
          <article className="prose-card">
            <p className="eyebrow">Numerical source</p>
            <h2>Frozen World Bank data</h2>
            <p>All land-area figures come from the supplied frozen World Bank indicator archive <code>AG.LND.TOTL.K2</code>. This release uses each country’s latest non-null value: {report.areaSourceYears.join(", ")}.</p>
            <p>Land area excludes inland water. Square-mile values are calculated at display time using <code>1 km² = 0.3861021585424458 mi²</code>. Scores always use unrounded square-kilometre values.</p>
          </article>
          <article className="prose-card">
            <p className="eyebrow">Visual source</p>
            <h2>Natural Earth silhouettes</h2>
            <p>Country shapes use Natural Earth Admin 0, 1:50m, version 5.1.1. They are simplified, locally bundled, and illustrative. Shape-derived area is never used for scoring.</p>
            <p>Comparisons use an Equal Earth equal-area projection and one common scale. Very small countries may be marked with a labelled dot so they remain legible.</p>
          </article>
          <article className="prose-card">
            <p className="eyebrow">Documented exceptions</p>
            <h2>Palestine &amp; Vatican City</h2>
            <p>Palestine maps the World Bank <code>PSE</code> record “West Bank and Gaza” to the in-game name Palestine, with an explicit Natural Earth mapping.</p>
            <p>Vatican City is absent from the source table, so Areale uses the specified manual supplement of 0.49 km² and a small manually maintained geometry marker.</p>
          </article>
        </div>

        <section className="data-ledger">
          <p className="eyebrow">Release ledger</p>
          <dl>
            <div><dt>Playable countries</dt><dd>{report.countryCount}</dd></div>
            <div><dt>Area data version</dt><dd>{report.dataVersion}</dd></div>
            <div><dt>Geometry version</dt><dd>{report.geometryVersion}</dd></div>
            <div><dt>Missing values</dt><dd>{report.missingValues.length}</dd></div>
          </dl>
          <p>Natural Earth vector data is in the public domain. Flag assets are supplied by the open-source <code>flag-icons</code> package (MIT). World Bank indicator data is provided under the World Bank’s data terms.</p>
        </section>
        <Link className="button button-primary centered-action" href="/">Play Areale</Link>
      </main>
      <SiteFooter />
    </div>
  );
}
