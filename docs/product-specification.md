# Codex build prompt — Areale

You are building and deploying a production-ready first version of a geography web game called **Areale**.

## Working repository

Use this GitHub repository:

`https://github.com/tom-mcarthur03/areale`

Work directly in that repository. Preserve any existing useful files, but assume the repository may be empty. Create clear commits as you complete major milestones. Do not stop at a static mock-up: build a working, tested, deployable application.

## Files supplied with this prompt

1. `API_AG.LND.TOTL.K2_DS2_en_csv_v2_249.zip`
   - This is the frozen World Bank land-area dataset for the game.
   - Keep the raw ZIP in the repository under `data/raw/` for traceability.
   - Parse the CSV inside it and create a cleaned, versioned local dataset used by the app.

2. `areale_ui_reference.png`
   - This is the chosen visual direction.
   - Treat it as a style and hierarchy reference, not a literal source of truth.
   - Where the mock-up conflicts with this specification, this written specification wins.

## Product summary

Areale is a country-size guessing game. The player is shown a target country and must guess a different country whose **land area** is as close as possible to the target.

The site has two modes:

- **Daily**: five rounds, the same five target countries for everyone, one ranked attempt per anonymous browser identity per day, and a daily leaderboard.
- **Endless**: one round after another indefinitely, with only a per-round score and no cumulative score or leaderboard.

The site must be responsive and work well on desktop and mobile.

## Brand and UI direction

The name is **Areale**.

The exact homepage tagline is:

> Come and 'ave a go if you think you're 'ard enough

Use the supplied light mock-up as the visual direction:

- warm off-white or parchment background;
- dark ink/navy typography;
- muted green and muted blue accents;
- restrained cartographic details, faint map/grid/coordinate textures;
- elegant editorial-atlas feel;
- refined cards, subtle borders and shadows;
- clear serif display typography paired with a readable sans-serif body font;
- polished but not corporate, childish, or visually noisy.

Do not copy any incorrect example numbers or functional details from the image. Do not include fun facts in this version. Build the data structure so facts can be added later without redesigning the app.

## Technology and deployment

Use:

- Next.js with the App Router;
- TypeScript with strict mode;
- React;
- Tailwind CSS or clean CSS modules;
- Supabase Postgres for Daily games, attempts, and leaderboards;
- Vercel as the deployment target;
- local, bundled flag assets from a maintained package such as `flag-icons`, or another reliable open-source SVG flag package;
- Natural Earth Admin 0 vector data for country silhouettes;
- an equal-area geographic projection for visual comparison, preferably `geoEqualEarth` from `d3-geo`.

Do not require Docker, a local PostgreSQL installation, or a separate backend service.

Create:

- `.env.example` with all required variables and explanatory comments;
- a Supabase SQL migration/schema file;
- a detailed `README.md` with exact local setup, Supabase setup, Vercel deployment, data preparation, and troubleshooting steps;
- automated tests for core scoring, closest-country logic, Daily generation, and server validation.

Never commit real secrets.

## Eligible countries

The playable set contains exactly 195 countries:

- all 193 UN member states;
- Palestine;
- Vatican City.

Exclude dependencies and overseas territories as separate answers.

Use a manually maintained canonical country manifest with:

- display name;
- ISO alpha-2 code;
- ISO alpha-3 code;
- World Bank source name/code where applicable;
- continent or broad region for Daily curation;
- aliases for autocomplete;
- flag code;
- geometry mapping key;
- optional future `facts` field, currently empty.

The target country must not appear as a selectable guess.

A country may be guessed again in later rounds of the same Daily game.

## Land-area data

Use the supplied World Bank indicator archive `AG.LND.TOTL.K2` as the fixed numerical source.

Rules:

- use **land area**, excluding inland water;
- parse the uploaded archive locally during a data-preparation step;
- for each eligible country, use the latest non-null value available in the supplied frozen file;
- freeze the cleaned output into a committed versioned JSON or TypeScript data file;
- do not call the World Bank API at runtime;
- store square kilometres as the authoritative numerical value;
- calculate square miles at display time using `1 km² = 0.3861021585424458 mi²`;
- display both units rounded to the nearest whole unit, while retaining full source precision internally;
- all scoring and closest-answer calculations must use the fixed numerical table, never polygon-derived area.

### Palestine

Manually map the World Bank record `PSE`, whose source display name is `West Bank and Gaza`, to the in-game display name **Palestine**. Use the latest non-null value in the supplied archive. Provide an explicit Palestine geometry mapping or a small manually supplied GeoJSON feature so the silhouette is available consistently rather than depending on ambiguous default naming.

### Vatican City

If Vatican City is absent from the supplied World Bank file, include it as an explicit manually maintained project record with land area `0.49 km²`, clearly marked as a manual supplement in the data metadata. Include its geometry manually if it is absent or unusable in the selected Natural Earth layer.

The data-preparation script must fail loudly if any of the 195 countries lacks a valid positive area or geometry after all mappings and manual supplements are applied.

## Autocomplete

The guess input must:

- show a flag and canonical country name for each suggestion;
- support keyboard navigation and screen readers;
- match case-insensitively;
- ignore accents and punctuation where practical;
- support common aliases and ISO alpha-2/alpha-3 codes;
- not support capital-city searches;
- not show country area before submission;
- exclude the current target;
- require the user to select a valid suggestion before submission;
- disable the submit button until a valid country is selected.

Include useful aliases such as:

- Czech Republic → Czechia;
- Ivory Coast → Côte d’Ivoire;
- South Korea → South Korea;
- North Korea → North Korea;
- DR Congo / DRC → Democratic Republic of the Congo;
- Congo → Republic of the Congo, while making the two Congos clearly distinguishable;
- East Timor → Timor-Leste;
- Swaziland → Eswatini;
- Burma → Myanmar;
- Cape Verde → Cabo Verde;
- Turkey → Türkiye.

## Game scoring

For target area `A_t` and guessed area `A_g`, calculate percentage error:

`p = abs(A_g - A_t) / A_t * 100`

The ordinary score is:

`round(1000 * exp(-0.02 * p))`

Calculate the percentage difference and exponential at full precision, then round the displayed and submitted per-round score to the nearest integer and clamp it to the range 0–1000.

The closest possible answer is the eligible non-target country with the smallest absolute area difference:

`abs(A_candidate - A_t)`

If the player guesses the closest possible answer, award exactly **1,000 points**, regardless of the exponential score. If there is an exact tie for closest possible country, every tied country counts as a best answer and earns 1,000.

Use unrounded source values for all comparisons. Implement and test this server-side as the authoritative logic.

After each submission reveal:

- target country name and flag;
- guessed country name and flag;
- both land areas in km² and mi²;
- absolute difference in km² and mi²;
- percentage difference;
- whether the guess is larger or smaller;
- the score for that round;
- the closest possible answer;
- the closest possible answer’s area, percentage difference, and theoretical score;
- a clear “closest possible” success state when the player earned 1,000.

The user cannot skip, edit, undo, or change a submitted answer.

There is no time limit and time does not affect the score.

## Country-shape visualisation

Use Natural Earth Admin 0 vector geometry, preferably 1:50m resolution, preprocessed into a compact local file. Do not scrape map images. Do not fetch the full geometry at runtime from a third-party server.

Use an equal-area projection so visual area comparison is not distorted by latitude.

### Side-by-side view

- This is the default result view.
- Render target and guess at exactly the same map scale.
- Determine one common scale from the union of the displayed projected bounds; never resize each country independently to fill its own panel.
- Preserve normal north-up orientation.
- Clearly label each silhouette with flag, name, and area.

### Overlay view

- Provide one simple segmented control: `Side by side | Overlay`.
- Centre shapes consistently using projected bounds centre or a documented centroid strategy.
- Preserve scale and orientation.
- Target should be solid; guess should be semi-transparent with a distinct outline.
- No dragging, rotation, resizing, zoom controls, or map toggles.
- Include a compact legend.

### Best-answer display

Show the best answer’s name and statistics immediately after submission. Add one button:

`Show on comparison`

When enabled:

- side-by-side becomes a three-country comparison;
- overlay adds the best answer as a clearly distinguishable outline, avoiding muddy three-layer fills;
- button text becomes `Hide best answer`.

### Tiny countries

When the smaller displayed country is below an area ratio of `1:2500` relative to the largest displayed country, represent it as a labelled minimum-size dot rather than an illegible polygon. Show a note:

`Shown as a dot because it is too small to display clearly at this scale.`

The dot is a legibility marker, not a false depiction of exact dimensions.

### Distant islands

Use complete sovereign geometry in principle, but remove tiny, very distant components that would make the silhouette unreadable. Implement this deterministically in preprocessing:

- retain all major components;
- retain components representing at least 0.5% of the country’s polygon area;
- permit a small explicit exception/configuration file for island and transcontinental states;
- manually inspect at least Indonesia, Philippines, Japan, New Zealand, Greece, Chile, Russia, United States, Kiribati, Fiji, and Cabo Verde;
- do not remove major constituent islands merely because the country has no mainland;
- document exceptions.

The silhouette is illustrative; the numerical World Bank value remains authoritative.

## Daily mode

Daily mode contains exactly five unique target countries.

All players receive the same countries in the same order for a given date.

The Daily game resets at **00:00 UTC**. The interface may call this midnight GMT, but the implementation must use UTC consistently.

Do not expose a predictable public seed that allows tomorrow’s countries to be derived in advance.

Generate the Daily set server-side and save it in the database the first time that date is requested. Once stored, never replace or regenerate that date’s set.

### Light curation

Use deterministic constrained random selection based on a server secret and date, then persist the result.

Create five area bands by sorting the 195 countries by log10 land area and dividing them into five approximately equal-count bands.

A valid Daily set must satisfy:

- five unique targets;
- at least three different area bands;
- no more than two countries from one area band;
- at least three broad geographic regions/continents;
- no more than one microstate from the bottom defined microstate group;
- avoid any target used in either of the previous two Daily games where feasible;
- retry deterministically with an incrementing counter until constraints are satisfied;
- include a safe fallback after a bounded number of attempts and log when fallback is used.

Store the selected country codes, order, date, data version, and curation version.

### Daily progress

During a question show:

- `Daily · n of 5`;
- the target flag and country name;
- the prompt `Which country is closest in land area?`;
- autocomplete input;
- `Last round: X` after the first round;
- running `Total: Y`.

After each result, provide `Next country`.

After round five show:

- total score;
- rank for that day;
- five-round breakdown;
- share action;
- leaderboard action;
- `Play Endless` action.

The maximum displayed total is 5,000.

## Endless mode

Endless mode continues one round at a time indefinitely.

Rules:

- no cumulative score;
- no public leaderboard;
- show only the score and result for the current round;
- allow the next random target with `Another country`;
- avoid immediate repetition of the same target;
- an optional locally stored `Countries played` counter is acceptable but visually secondary;
- nickname is not required for Endless mode.

## Anonymous nickname and attempt enforcement

Daily play uses anonymous nickname-based participation.

- allow duplicate nicknames;
- nickname is not an account or unique identity;
- generate a random anonymous player UUID in the browser;
- store it in a secure same-site cookie where possible, with a local-storage fallback if required;
- hash or otherwise transform the identifier before database storage;
- remember the nickname locally;
- allow 2–20 visible characters;
- trim whitespace;
- Unicode-normalise;
- block control characters and markup;
- enforce a server-side banned-word list, including obvious punctuation/spacing substitutions;
- do not collect email, real name, precise location, or represented country;
- do not use IP address as the primary identity or store it in the application database.

Enforce one completed Daily attempt per anonymous player identifier per UTC date. Acknowledge in the README that anonymous enforcement deters casual replay but cannot prevent clearing browser data or changing device.

Create a server-issued signed Daily session containing the game/date identity. The server must validate every target, guess, round order, and score before accepting a leaderboard result. Never trust a client-submitted total score.

Use rate limiting or conservative abuse protection suitable for Vercel/Supabase without adding invasive tracking.

A refresh must resume the same Daily session and must not allow a new target set or alteration of already submitted guesses.

## Leaderboard

Publicly show only:

- rank;
- nickname;
- score.

Current-day leaderboard:

- ranked by higher verified total score;
- ties ranked by earlier verified completion timestamp;
- expose up to the top 1,000 entries;
- visually emphasise the top ten;
- show the current player’s own rank even if outside the currently visible rows, when available.

Historical retention:

- allow the previous 31 UTC dates to be selected;
- for completed past days, publicly retain/show only the top ten nickname-and-score snapshots;
- keep enough recent attempt data for current ranking and cleanup;
- provide a documented cleanup strategy or scheduled database function for data older than 31 days.

Only one verified leaderboard entry per player/date.

## Sharing

After completing Daily mode, provide a non-spoiling share result using the Web Share API where available and clipboard fallback otherwise.

Format approximately:

`Areale — 31 July 2026`
`4,218 points`
`🟩🟩🟨🟩🟨`
`Rank #37`

Do not reveal country names or guesses.

Use these score bands for the five coloured round indicators. They correspond approximately to fixed ordinary-answer percentage errors on the `0.02` curve:

- 🟩 905–1,000: up to 5% error;
- 🟨 741–904: over 5% and up to 15% error;
- 🟧 497–740: over 15% and up to 35% error;
- ⬛ 0–496: over 35% error.

## Required screens and interactions

### Landing page

- prominent `AREALE` branding;
- exact tagline;
- Daily card: five rounds, one attempt, global daily leaderboard, reset information;
- Endless card: unlimited single rounds, no leaderboard;
- nickname input associated with Daily play;
- links/actions for How to play, Leaderboard, and About/data sources.

### How-to-play modal

Explain concisely:

- guess the other country closest in land area;
- target cannot be selected;
- area is revealed only after submission;
- land area excludes inland water;
- closest possible answer gets 1,000;
- Daily contains five rounds;
- no timer.

Put the exact scoring formula behind a small expandable `How scoring works` section.

### Question screen

- single dominant target card;
- flag and country name;
- no area or silhouette before submission;
- autocomplete and submit;
- clear focus states and keyboard support;
- running score elements appropriate to the selected mode.

### Result screen

- transform smoothly from the question rather than feeling like a disconnected site;
- make score the primary result;
- then percentage and larger/smaller status;
- then numerical area comparison;
- then side-by-side/overlay silhouette panel;
- then closest possible answer and comparison control;
- then next-round action.

### Final Daily screen

- total score;
- rank;
- five-round list;
- share;
- leaderboard;
- Endless entry point.

### Leaderboard

- current date and previous 31 days;
- clean rank/nickname/score table;
- top ten prominent;
- current user pinned when relevant;
- responsive and accessible.

## Accessibility and quality

- meet WCAG AA contrast for text and controls;
- fully keyboard-operable autocomplete, tabs, modal, and buttons;
- visible focus rings;
- semantic HTML and sensible ARIA only where needed;
- meaningful labels for flags and silhouettes;
- respect reduced-motion preferences;
- avoid layout shift;
- optimise SVG/GeoJSON payloads;
- ensure mobile tap targets are large enough;
- provide clear loading, empty, offline, and error states;
- preserve in-progress Daily state across refreshes;
- avoid hydration errors.

## Database design

Create a sensible minimal Supabase schema, likely including:

- `daily_games`;
- `daily_attempts`;
- optional `daily_rounds` or validated JSON round payload;
- `daily_top_ten_archive` if useful;
- any minimal rate-limit/session table if required.

Use constraints and unique indexes to enforce:

- one stored game per date;
- one verified attempt per anonymous player/date;
- valid score bounds;
- immutable completed attempts where practical.

Use Row Level Security. Prefer server-only service-role operations for sensitive generation and validation. Do not expose the service-role key to the client.

Provide a complete SQL migration that can be pasted into the Supabase SQL editor.

## Data preparation and reproducibility

Create scripts, preferably under `scripts/`, that:

1. extract and parse the supplied World Bank ZIP;
2. build the 195-country canonical manifest;
3. select the latest non-null area for each country;
4. map Palestine manually;
5. supplement Vatican City if absent;
6. download or ingest the chosen Natural Earth Admin 0 dataset from its official source;
7. map, dissolve, clean, simplify, and project geometries;
8. apply deterministic remote-island filtering and explicit exceptions;
9. verify all 195 records;
10. precompute each target’s closest possible country or tied countries;
11. produce compact versioned runtime data files;
12. write a validation report listing source year, manual overrides, missing values, duplicate mappings, and geometry exceptions.

The final deployed app must use committed processed files and must not depend on data downloads during runtime or Vercel build unless explicitly documented and robust.

## Tests

At minimum include tests for:

- scoring formula at representative percentage differences;
- best-answer override to 1,000;
- tied best answers;
- target exclusion;
- closest-country precomputation;
- km²-to-mi² conversion;
- country manifest has exactly 195 unique countries and unique ISO codes;
- all areas are positive;
- every country has a flag and geometry mapping;
- Daily set has five unique targets and meets curation constraints;
- deterministic Daily generation for the same date/secret;
- server rejects altered target order, altered guesses, duplicate submission, or forged score;
- leaderboard tie ordering by earlier completion timestamp;
- autocomplete aliases;
- resume behaviour after refresh where practical.

Run linting, type checking, tests, and a production build before declaring completion.

## Content/source page

Add an About/data sources view that states clearly:

- numerical land area comes from the supplied frozen World Bank `AG.LND.TOTL.K2` dataset;
- land area excludes inland water;
- square-mile values are conversions;
- silhouettes use Natural Earth and are illustrative;
- numerical scoring never uses polygon-derived area;
- Palestine and Vatican City require documented manual mapping/supplementation;
- dataset and geometry version/retrieval metadata.

Include relevant licences/attributions required by any package or dataset used.

## Delivery requirements

Complete as much as possible autonomously. Make executive implementation decisions consistent with this specification rather than repeatedly asking minor questions.

At the end, provide:

1. a concise summary of what was built;
2. the repository structure;
3. exact commands to run locally;
4. exact Supabase setup steps, including the SQL file to execute;
5. the exact environment variables the user must populate and where each value comes from;
6. exact Vercel deployment steps;
7. any steps that require the user to click or paste a secret;
8. test/build results;
9. known limitations and the smallest sensible next improvements.

Do not claim the site is deployed unless deployment has actually succeeded and the public URL has been tested.

## Priority order

If time is constrained, prioritise in this order:

1. accurate country dataset and scoring;
2. fully working Daily five-round flow;
3. server-side validation and database leaderboard;
4. responsive autocomplete with flags;
5. correct same-scale side-by-side comparison;
6. Endless mode;
7. overlay and best-answer visualisation;
8. polished atlas-style UI and animations;
9. historical leaderboard and automated cleanup.

The first release must be genuinely playable and deployable, not merely a visual prototype.
