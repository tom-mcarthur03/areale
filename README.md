# Areale

Areale is a production-ready country-size guessing game. A player sees a target country and chooses a different country whose **land area** is as close as possible.

- **Daily:** the same five server-generated targets for everyone, one verified anonymous attempt per browser and UTC date, plus a public leaderboard.
- **Endless:** unlimited single rounds with no cumulative score or leaderboard.
- **Data:** a frozen World Bank land-area archive and locally preprocessed Natural Earth 1:50m silhouettes. No third-party data is fetched at runtime.

The application uses Next.js 16 App Router, strict TypeScript, React 19, Supabase Postgres, local `flag-icons` assets, `d3-geo` Equal Earth projection, Vitest, and Vercel.

## What is implemented

- Exactly 195 playable countries: 193 UN members, Palestine, and Vatican City.
- Explicit versioned country manifest with ISO codes, World Bank mappings, regions, aliases, flags, geometry keys, and an empty future `facts` field.
- Latest non-null value from the supplied frozen World Bank archive (2023 for this release), with the required Palestine mapping and 0.49 km² Vatican supplement.
- Server-authoritative scoring, tied-best handling, target exclusion, and closest-answer precomputation.
- Deterministic secret-backed Daily curation with five area bands, region/microstate constraints, prior-two-day avoidance, persistence, and bounded fallback.
- Signed, HTTP-only Daily and Endless sessions; refresh-safe Daily progress; hashed anonymous player identity; server nickname validation; database-backed rate limiting.
- Keyboard- and screen-reader-friendly autocomplete with aliases, ISO codes, punctuation/accent folding, flags, and no pre-submit area disclosure.
- Same-scale side-by-side and overlay country comparison in an equal-area projection, best-answer outline, and the required tiny-country dot rule.
- Current and 31-day historical leaderboard views, Web Share/clipboard result sharing, responsive layout, reduced-motion support, and clear error/empty/loading states.
- Supabase RLS schema, immutable stored Daily games, one-attempt database constraints, archive/cleanup function, and no browser-exposed database key.

## Scoring

For target land area `A_t` and guessed land area `A_g`, Areale calculates the absolute percentage difference at full precision:

`p = abs(A_g - A_t) / A_t * 100`

An ordinary answer scores `round(1000 * exp(-0.02 * p))`, clamped to the integer range 0–1,000. The closest possible valid non-target answer always overrides the curve and receives exactly 1,000 points, including every answer tied for closest. Per-round scores are calculated and rounded on the server before they are returned to the client or stored. A five-round Daily therefore has a maximum score of 5,000.

Non-spoiling share results use bands tied to the new curve: 🟩 905–1,000 (approximately up to 5% error), 🟨 741–904 (up to 15%), 🟧 497–740 (up to 35%), and ⬛ 0–496 (over 35%).

## Repository structure

```text
app/
  api/                    Daily, Endless, and leaderboard route handlers
  about/                  About and data-source page
  leaderboard/            Historical leaderboard page
  globals.css             Atlas-style responsive design system
  layout.tsx              Metadata and social card wiring
  page.tsx                Main game application
components/               Game screens, accessible combobox, comparison map, modal
data/
  country-manifest.v1.json
  geometry-exceptions.v1.json
  processed/              Frozen runtime table and validation report
  raw/                    Supplied World Bank and Natural Earth source archives
docs/                     Product specification and supplied UI reference
lib/                      Scoring, curation, sessions, formatting, server stores
public/
  data/geometries.v1.json Compact local runtime geometry
  og.png                  Areale social preview
scripts/                  Reproducible manifest and data-preparation scripts
supabase/migrations/      Paste-ready production SQL
tests/                    Core data, scoring, Daily, validation, search, ranking tests
```

## Local setup

### Requirements

- Node.js 20.9 or newer (Node 22 or 24 LTS is suitable).
- pnpm 11.9.0. Corepack can install the version declared in `package.json`.

### Run without Supabase

This is the fastest way to inspect the full application locally. Daily games and attempts live in process memory and reset when the server restarts.

```bash
corepack enable
pnpm install
cp .env.example .env.local
pnpm dev
```

On Windows PowerShell, replace the copy command with:

```powershell
Copy-Item .env.example .env.local
```

Leave the Supabase and secret values blank and keep `AREALE_DEMO_MODE=true`. Development-only secret fallbacks are used automatically. Open [http://localhost:3000](http://localhost:3000).

### Run against Supabase

Complete the Supabase setup below, then place the real values in `.env.local`:

```dotenv
NEXT_PUBLIC_SITE_URL=http://localhost:3000
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_ROLE_KEY=sb_secret_...
DAILY_GAME_SECRET=<independent-random-value>
SESSION_SIGNING_SECRET=<independent-random-value>
PLAYER_HASH_SECRET=<independent-random-value>
AREALE_DEMO_MODE=false
```

Never commit `.env.local`; it is ignored by Git.

## Supabase setup

1. Sign in at [supabase.com](https://supabase.com), create an organisation if needed, then create a new project. Choose a strong database password and save it in a password manager; Areale itself does not use that password.
2. Open **SQL Editor → New query**. Paste the complete contents of [`supabase/migrations/202607310001_areale.sql`](supabase/migrations/202607310001_areale.sql) and select **Run**. The script creates the tables, checks, unique indexes, RLS, server-only functions, and cleanup routine.
3. Open the project’s **Connect** dialog or **Project Settings → Data API** and copy the **Project URL** into `SUPABASE_URL`.
4. Open **Project Settings → API Keys**. Create or reveal a **Secret key** beginning `sb_secret_` and copy it into `SUPABASE_SERVICE_ROLE_KEY`. The legacy `service_role` JWT also works, but a new Secret key is preferred. This value bypasses RLS and must remain server-only. Areale intentionally needs no publishable/anon browser key.
5. Generate three independent secrets. Run the following command three separate times and assign one output to each of `DAILY_GAME_SECRET`, `SESSION_SIGNING_SECRET`, and `PLAYER_HASH_SECRET`:

   ```bash
   node --input-type=module -e "import {randomBytes} from 'node:crypto'; console.log(randomBytes(48).toString('base64'))"
   ```

6. Set up retention: open **Integrations → Cron**, create a job named `areale-archive-cleanup`, use schedule `5 0 * * *` (00:05 UTC every day), and run this SQL snippet:

   ```sql
   select public.archive_and_cleanup_areale();
   ```

   This snapshots each completed day’s top ten, deletes detailed prior-day attempts, retains 31 days of snapshots, and clears old rate-limit rows. Run the function once manually from SQL Editor after the first completed day to verify it.
7. In **Table Editor**, confirm `daily_games`, `daily_attempts`, `daily_top_ten_archive`, and `areale_rate_limits` exist. Do not add public RLS policies; all sensitive operations go through server routes using the secret key.

## Environment variables

| Variable | Required in production | Where it comes from | Exposure |
|---|---:|---|---|
| `SUPABASE_URL` | Yes | Supabase Connect dialog / Project Settings → Data API → Project URL | Server only in this app |
| `SUPABASE_SERVICE_ROLE_KEY` | Yes | Supabase Project Settings → API Keys → Secret key (`sb_secret_...`) | **Secret; server only** |
| `DAILY_GAME_SECRET` | Yes | Generate locally with the command above | **Secret; server only** |
| `SESSION_SIGNING_SECRET` | Yes | Generate independently | **Secret; server only** |
| `PLAYER_HASH_SECRET` | Yes | Generate independently | **Secret; server only** |
| `NEXT_PUBLIC_SITE_URL` | Recommended | Final canonical `https://...` deployment URL | Public by design |
| `AREALE_DEMO_MODE` | Local only | Set to `true` only for no-Supabase local development | Never enable in production |

Changing any of the three application secrets invalidates related sessions or changes future deterministic Daily selection. Keep them stable and never reuse one value for multiple variables.

## Vercel deployment

1. Push the `main` branch to `https://github.com/tom-mcarthur03/areale`.
2. Sign in at [vercel.com](https://vercel.com), select **Add New → Project**, connect GitHub if necessary, and import `tom-mcarthur03/areale`.
3. Leave **Framework Preset** as Next.js, **Root Directory** as `.`, and the standard build/output settings unchanged. The committed `pnpm-lock.yaml` and `packageManager` field select pnpm.
4. Before deploying, open the import screen’s **Environment Variables** section. Add the five required server variables from the table above to **Production** and **Preview**. Mark the Supabase key and all three random secrets as sensitive. Do not add `AREALE_DEMO_MODE`.
5. Select **Deploy**. When the first deployment succeeds, copy its production URL (for example `https://areale.vercel.app`).
6. Open **Project → Settings → Environment Variables**, add `NEXT_PUBLIC_SITE_URL` with that exact HTTPS origin to Production and Preview, then redeploy from **Deployments → … → Redeploy**. Environment variable changes apply only to new deployments.
7. Test the public URL: load the home page, complete one Daily round, refresh and resume, complete all five rounds, verify the current leaderboard, start two Endless rounds, and open `/about`.
8. Optional: in **Settings → Domains**, add a custom domain, update `NEXT_PUBLIC_SITE_URL` to the final canonical domain, and redeploy once more.

For isolated Preview data, create a second Supabase project and use its URL/key for Vercel’s Preview environment. If Preview and Production share one Supabase project, they also share the same Daily attempts and must use the same three application secrets.

## Data preparation

The deployed application uses only committed processed files. Regeneration does not call the World Bank API.

```bash
pnpm data:manifest
pnpm data:prepare
```

`data:manifest` rebuilds the explicit canonical manifest from the maintained naming/alias overrides and the supplied archive’s source names. `data:prepare` extracts both committed archives, selects each country’s latest positive World Bank value, applies the Palestine and Vatican exceptions, filters distant Natural Earth components deterministically, validates all 195 records, precomputes best answers and area bands, and writes:

- `data/processed/countries.v1.json`
- `public/data/geometries.v1.json`
- `data/processed/validation-report.v1.json`

The script exits non-zero if any country lacks a positive area or geometry. Numerical scoring never uses polygon-derived area.

## Verification

Run the full local quality gate:

```bash
pnpm data:prepare
pnpm typecheck
pnpm lint
pnpm test
pnpm build
```

The tests cover the scoring curve, closest override, ties, conversions, target exclusion, all 195 records, geometry/flag coverage, Daily determinism and constraints, altered sessions and guesses, forged-score resistance, refresh-safe signed progress, aliases, and leaderboard tie ordering.

## Operational notes and limitations

- One-attempt enforcement is intentionally anonymous. The signed cookie plus hashed identifier deters casual replay but cannot prevent a player clearing browser data or using another device.
- Nicknames are not accounts and need not be unique. The app stores no email, real name, precise location, represented country, or application IP record.
- Supabase-backed rate limiting is intentionally conservative and identity-based. Vercel’s platform firewall can be added later if traffic requires broader protection.
- Natural Earth displays de facto boundaries and is illustrative. The numerical World Bank table is always authoritative.
- The Vatican polygon is a tiny manual marker and is normally replaced by the specified minimum-size dot when compared with a much larger country.
- The smallest sensible next improvements are automated end-to-end tests against an isolated Supabase preview project, Vercel Firewall rules after real traffic is understood, and editorial country facts using the already reserved `facts` field.

## Troubleshooting

- **“Supabase is not configured.”** Production requires both `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`; add them in Vercel and redeploy.
- **Daily session expired.** Confirm all three application secrets are stable across the active deployment and the browser accepts same-site cookies.
- **Database function not found.** Re-run the migration SQL and confirm `get_areale_attempt_rank` and `consume_areale_rate_limit` appear under Database Functions.
- **Historical leaderboard is empty.** Run `select public.archive_and_cleanup_areale();` once, then check the Cron job history.
- **A country shape fails to load.** Confirm `public/data/geometries.v1.json` is present and rerun `pnpm data:prepare`.
- **Vercel still uses old variables.** Redeploy after changing variables; existing deployments do not receive environment updates.

## Attribution

- Land area: World Bank indicator `AG.LND.TOTL.K2`, supplied frozen archive, data year 2023 for this release.
- Silhouettes: [Natural Earth](https://www.naturalearthdata.com/), Admin 0 Countries, 1:50m, version 5.1.1 (public domain).
- Flags: [`flag-icons`](https://github.com/lipis/flag-icons), MIT licence.
