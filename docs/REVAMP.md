# Revamp handoff (read this first in a new session)

Single source of truth for the lightweight rewrite. It was built on branch
`revamp` and merged into **`main`**; work on `main` now and keep `revamp`
equal to it. Update the checklist at the end of every phase. Last updated:
2026-12-27 (after the Games section; next: [AUTO_UPDATE_PLAN.md](AUTO_UPDATE_PLAN.md)).

## Goal

Replace the heavy FastAPI + pandas + React app (`backend/`, `frontend/`) with a
small, typed, fast app that is simple to use:

- `pipeline/` (Python, offline): downloads NBA data into one SQLite file and
  trains the xFG model.
- `app/` (TypeScript, online): reads that file (read-only) and serves the API +
  web UI on http://localhost:8000. It never calls NBA.com.

The old `backend/` and `frontend/` were deleted in Phase 7 (last present in
`0b61921`). Their untracked leftovers on disk are ignored by git.

## Decisions made by the user (do not re-ask)

1. Build and run **locally** first; must stay deployable to a **free public
   host later** (Phase 8, not now).
2. **Player-first:** player profile, player vs player, player vs model. Games
   were minor at first (changed by decision 7). **Ask AI is removed completely** (no Gemini, no MCP app server).
3. UI follows **Material Design 3**, simple and modern: simple colours, clear
   navigation, modern fonts. The old frontend's look is **not** reused.
4. **Fix 2 (league-adjust)** for player vs model: show (player actual −
   expected) − (league actual − expected), same season and season type. See
   `pipeline/MODEL_CARD.md`.
5. **No assumptions or invented numbers.** Every number in docs or the UI must
   come from a measured run or the database. Say plainly when something was not
   checked.
6. The user is not a programmer: explain in plain language with examples;
   keep everything free.
7. (2026-12-17) **Games became a full section** (it was "minor" before): a 5th
   navigation destination with upcoming and finished games, a team-only
   search, all filters, game pages with team and player stats. Team stats live
   inside game pages (no separate team pages). Player-name search stays in
   Players only. Empty filters show only "No games match these filters".
8. (2026-12-17) Game **predictions** are a saved idea only: do not build until
   the user asks.
9. (2026-12-21) Times always show the time zone ("7:00 PM EST") in the
   viewer's own zone, and games are grouped by the viewer's local day.
10. (2026-12-27) **Automatic updates approved**, with live in-game scores and a
    6 AM Windows scheduled task: [AUTO_UPDATE_PLAN.md](AUTO_UPDATE_PLAN.md).
    Not started.
11. "Push" means push `main` and keep `revamp` equal:
    `git push origin main main:revamp`.

## Stack (pinned exact versions, each released ≥ 2 weeks before install)

- **App:** Node 24, npm (pnpm not installed), Hono 4 + `@hono/node-server`,
  zod + `@hono/zod-validator`, Hono RPC typed client (`hc`), better-sqlite3 +
  Drizzle ORM (read-only), React 19, Vite 8, TanStack Router + Query,
  Tailwind 4, d3-scale/shape/array (charts drawn as SVG by hand), cmdk,
  `@material/material-color-utilities`, Roboto Flex font, Biome (lint/format),
  Vitest. TypeScript 7 for type checking. The server runs `.ts` files directly
  on Node 24 (no server build step).
- **Pipeline:** Python 3.12, uv, nba_api 1.11.4, pandas 3.0.3,
  scikit-learn 1.9.0, pytest, ruff.
- **Not used / removed:** FastAPI, recharts, react-router, OpenAPI codegen,
  drizzle-kit, MLflow, SHAP, xgboost, Prometheus, rate limiters, Gemini.

## Layout

```
db/schema.sql            single source of truth for the database tables
data/nba.db              the database (gitignored), ~139 MB
data/models/             saved xFG model + JSON report (gitignored)
pipeline/                Python: refresh, train, score, status
  DATA_CARD.md           where the data comes from, counts, checks, limits
  MODEL_CARD.md          how the model is trained, results, known issues
app/src/server/          Hono API (create-app.ts, services/, db/schema.ts)
app/src/web/             React UI (routes/, lib/api.ts)
app/tests/               Vitest; tests use a made-up DB (tests/fixtures/seed.ts)
refresh-data.bat         double-click: download latest data + score new shots
start-app.bat            double-click: build the web pages and start the app
setup.ps1                one-time install of app/ and pipeline/ dependencies
```

## How to run

```
.\setup.ps1                              # once: npm ci + build, uv sync
refresh-data.bat                         # or: cd pipeline && uv run nba-pipeline refresh
start-app.bat                            # build + start, opens the browser
cd pipeline && uv run nba-pipeline train # retrain; activates only if it passes its gate
cd pipeline && uv run nba-pipeline status
cd app && npm run dev                    # dev server, http://localhost:8000
cd app && npm run build && npm start     # production
```

Checks: `cd app && npx tsc --noEmit && npx biome check . && npx vitest run`;
`cd pipeline && uv run ruff check . && uv run pytest -q`.
CI (`.github/workflows/ci.yml`) runs the same checks on push and pull request.
(If a `VIRTUAL_ENV` from the old backend is still set in your shell, prefix uv
commands with `VIRTUAL_ENV=`.)

## Phase checklist

- [x] **0 Scaffold** — `cbf7fe1`
- [x] **1 Data** — resumable refresh, `db/schema.sql`, schema-drift test — `a034c68`
- [x] **2 Model** — xFG train/gate/score + data and model cards — `6f9b691`, `50fa6ff`
- [x] **3 API** — all player routes, league-adjusted vs model, 29 tests — `8b25735`
- [x] **4a Design system** — M3 tokens from seed `#3D6FD9` (SchemeTonalSpot,
      light + dark, `npm run theme`), Roboto Flex, Material Symbols as inline SVG,
      components in `app/src/web/components/m3.tsx`, app shell (rail ≥ 768 px,
      bottom bar on phones, light/dark toggle), `/styleguide` page — `cdf74e0`.
      **Look approved by the user on 2026-12-17 (as is: navy primary, soft pink
      tertiary). Do not change colours/fonts without asking.**
- [x] **4b Player screens** — Home (search, league leaders with season picker,
      "About the data"), `/players` search page (`?q=`), `/players/:id`
      (header, season picker, regular/playoffs switch when the player has
      playoff games, 4 stat tiles with percentile, tabs Overview · Shooting ·
      Games · Impact; tab/season/type live in the URL). New in `m3.tsx`:
      SearchBar, SelectField, DataTable, ListItemLink, ErrorState. Charts:
      `components/charts/ShotChart.tsx` (court SVG, made/missed) and
      `TrendChart.tsx` (d3 line). All API calls go through `web/lib/queries.ts`.
      New API: `GET /leaders`; `/players/:id/impact` rows gained `teamAbbr`.
      35 tests. Checked with Playwright at 1280 px and 360/390 px, light and
      dark: no sideways scrolling. **Approved by the user on 2026-12-17**
      (with the search-focus fix and player photos, `16495e8`).
- [x] **5 Compare + Model screens** — `/compare?ids=a,b[,c]&season=&seasonType=`:
      pick 2–3 players (input chips + search in "pick" mode), side-by-side
      table with the best value per row highlighted, percentile bars per
      player. Player colours `--series-1..3` in `styles.css` (blue, orange,
      aqua; checked with the dataviz validator on our light and dark
      surfaces: colour-blind separation passes; in light mode orange/aqua are
      below 3:1 contrast, so every bar also prints its number).
      `/model?player=&season=&seasonType=`: headline league-adjusted number
      with its 95% range and a plain verdict (`web/lib/model.ts`), tiles for
      made / expected / league gap, zone forest plot
      (`components/charts/RangeChart.tsx`; zones under 20 shots listed, not
      drawn), "How to read this" with the player's own numbers, model facts
      from `model_info`. Player page got "Compare" and "Vs model" buttons.
      Router now writes plain query strings (`web/lib/search.ts`) instead of
      JSON (`ids="123"`). Checked: Dončić 2026-27 shows +5.8 (range +1.8 to
      +9.9), same as MODEL_CARD.md. 41 tests. First-load JS (gzip): home
      116 KB, compare 119 KB, model 127 KB. **Approved by the user on 2026-12-17.**
- [x] **6 Games (light)** — API `GET /games?date=YYYY-MM-DD` (default: newest
      game day; returns `prevDate`/`nextDate`) and `GET /games/:gameId`
      (10-digit id; box score per team, away first, with totals; the game's
      shots). Games are rebuilt from `player_games` (score = sum of player
      points); checked on the real DB: every game has 2 teams and summed
      points agree with W/L in every game; games with only one team
      downloaded are left out of lists. The list is built once per refresh
      (~130 ms first call, then 5–9 ms). Screens: `/games` (day-by-day with
      arrows), `/games/:id` (scoreboard, two box scores linking to players,
      two shot charts), "Latest games" card on Home, game-log dates link to
      games. Games is **not** a 5th nav destination (rule: 4). 45 tests.
      First-load JS: home 118 KB, games 116 KB. **Approved by the user on 2026-12-17.**
- [x] **7 Cleanup** — removed from git: `backend/`, `frontend/`, `ui-review/`,
      Dockerfile, docker-compose, `.dockerignore`, `render.yaml`, the old
      pipeline and container-release workflows, and the old docs
      (`DEPLOYMENT.md`, `MODEL_CARD.md`, `USER_GUIDE.md`; the new cards are
      in `pipeline/`). New CI (app: typecheck, lint, test, build; pipeline:
      ruff, pytest), dependabot for `app/` (npm) and `pipeline/` (uv).
      Rewritten: README, ARCHITECTURE, CURRENT_STATUS, AGENTS.md checks,
      `start-app.bat` (always rebuilds, then starts), `setup.ps1`.
      `.gitignore` now ignores `backend/` and `frontend/` so leftovers
      (old venv, old data, `backend/.env`) can never be committed.
      Install fix found while testing `setup.ps1`: a clean `npm ci` tried to
      compile better-sqlite3 from source (needs a C++ compiler) although it
      ships `prebuilds/win32-x64.node`; `app/.npmrc` now sets
      `ignore-scripts=true`. Removed unused `drizzle-kit`; `esbuild` 0.28.2 is
      now a direct dev dependency (`npm run theme` needs it; it used to come
      in through drizzle-kit). Verified: `setup.ps1` and `start-app.bat` run
      end to end; app 45 tests, pipeline 16 tests.
      Then, with the user's OK: deleted the untracked leftovers of
      `backend/` and `frontend/` from disk (old venv, old data, logs,
      `backend/.env`) and removed the old `docs/DATA_CARD.md` (its only
      uncommitted change was a stray "o"). **Not changed:** the agent role
      briefs in `.agents/`.
- [x] **Games section** (2026-12-17 → 2026-12-21), see below.
- [ ] **Automatic updates** ← NEXT, approved 2026-12-27: [AUTO_UPDATE_PLAN.md](AUTO_UPDATE_PLAN.md).
- [ ] **8 Hosting (future)** when the user wants it — ship `nba.db` with the app to a free host.

UI rules for 4–6: navigation has 5 destinations (Home, Players, Games, Compare,
Model; Games added in the Games section); bottom bar on phones, navigation rail on wider screens; 8 dp grid;
plain-language labels with short explanations; light + dark themes; keyboard
and contrast accessible; first-load JS < 150 KB gzipped (measured after 6: home 118 KB, model 127 KB; the
player page adds an 18 KB chunk when opened).
Verify with Playwright screenshots at phone and desktop width.

## Games section (2026-12-17 → 2026-12-21)

Six approved steps, each committed and reviewed:

1. `afa279e` schedule: new `schedule` table, `ScheduleLeagueV2` read with
   `fetch_raw` (the normalized dict is empty). Measured: 2024-25 1,314 games,
   2025-26 1,315, 2026-27 1,230; all 3,022 finals with box scores match summed
   box-score points; 2 finals (0022600379, 0022600380, 2026-12-16) had no box
   score at that refresh.
2. `9361692` Games screen (`/games`): team search (two teams = their games),
   All/Upcoming/Finished, date presets or custom dates, season type, Clear
   filters, all in the URL. `3727193` time zones on every time.
3. `d4a5080` finished game: Summary / Box score / Shot charts tabs; game
   leaders, team comparison bars (Compare's validated blue/orange), "Season so
   far" with league ranks and previous 5.
4. `4f290e9` upcoming game: key players, season so far, head to head. Records
   come from official finals, so games without box scores count (checked: 162
   of 162 team records match the schedule for 81 games, Dec 21–31). Games
   whose tip-off passed but are still "upcoming" show "Played · result after
   next refresh"; the Games page says how old the data is.
5. `750861e` Recent games card on the profile Overview (last 5, the team's
   next game, links to the game log and the team's games).
6. `dfdeb0e` navigation: back arrow on player and game pages, tab titles,
   `defaultPreload: "intent"` with route loaders, scroll restoration,
   `npm run journey` (15 checks, all pass on the real DB).

Measured after: app 62 tests pass; first-load JS 115.7 KB gzipped (after the
#28 dependency updates); game page chunk 4.6 KB, player page 9.8 KB.

## API (all GET, under /api)

`/health`, `/meta`, `/players/search?q=`, `/players/:id`,
`/players/:id/games`, `/players/:id/shooting`, `/players/:id/impact`,
`/compare?ids=a,b[,c]`, `/model/:id`,
`/games?date=`, `/games/:gameId`, `/teams`, `/schedule`,
`/games/:gameId/info`, `/games/:gameId/context` (see
[ARCHITECTURE.md](ARCHITECTURE.md) for what each returns),
`/leaders?stat=pts|reb|ast|stl|blk|tsPct&limit=10` (qualified players only:
≥ 10 games and ≥ 15 min a game). Optional query: `season=2025-26`
(default: newest), `seasonType=Regular Season|Playoffs`. Unknown `/api` paths
return JSON 404. Measured response time on the real DB: ≤ 50 ms.

## Known issues / limits (measured)

- Model over-predicts the current season by ~0.9 points (46.1% actual vs
  47.0% expected); cancelled in comparisons by Fix 2, still in the model.
- Shots dated up to 2026-05-15 are scored in-sample.
- `data/nba.db` is ~139 MB (bigger than the 30–60 MB estimate).
- `app/node_modules` is 366 MB, mostly the 116 MB Biome binary (dev only);
  the running app needs ~50 MB.
- Player bio fields exist only for the newest season's active players.
- The player header shows the player's *current* team, even when an older
  season is selected (it reads `players.team_id`; `player_seasons.team_id`
  could be used instead later).
- Position group for percentiles uses the first letter of the position
  ("F-G" counts as a forward), same rule as the old backend.
- On/off (Impact tab) and defender/shot-clock splits are regular season only.

## Rules for the next session

- Read [CURRENT_STATUS.md](CURRENT_STATUS.md) and this file, then
  `git log --oneline` on `main` to confirm the last step.
- Ask before merging Dependabot PRs or closing them; the open list is in
  CURRENT_STATUS.md.
- If `start-app.bat` is running, `npm ci` fails with EPERM on
  `better-sqlite3/prebuilds/win32-x64.node` (the running app holds it). Use
  `npm install` (keeps that file) or ask the user to close the app. Do not
  stop the user's app process yourself.
- Browser checks: `cd app && BROWSER=msedge npm run journey` with the app
  running on port 8000.
- Stage files explicitly; never run `git checkout -- .` or similar over the
  user's uncommitted work.
- Git Bash rewrites `/api/...` arguments into Windows paths: set
  `MSYS_NO_PATHCONV=1` before `curl` tests.
- Windows console is cp1252; Python that prints player names needs
  `sys.stdout.reconfigure(encoding="utf-8")`.
- Commit at the end of each phase, then update this checklist.
- Preview for the user: `cd app && npm run build && npm start`, then open the
  page with PowerShell `Start-Process "http://localhost:8000/..."` (in Git Bash,
  `cmd /c start` does not open the browser). The user cannot open scratchpad
  screenshots easily; show work in the browser.
- Playwright Chromium is installed (`npx playwright install chromium` done).
- Player photos load in the **browser** from `cdn.nba.com/headshots/...`
  (`components/PlayerAvatar.tsx`, person icon if it fails or offline). NBA's
  CDN blocks Playwright's bundled Chromium (`ERR_HTTP2_PROTOCOL_ERROR`) but
  real Edge/Chrome get 200: for screenshots with photos use
  `chromium.launch({ channel: "msedge", headless: false })`.
