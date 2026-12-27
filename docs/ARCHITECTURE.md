# Architecture

## Overview

```
 NBA.com stats API                                   your browser
        │  (only during refresh)                          │  http://localhost:8000
        ▼                                                  ▼
 pipeline/ (Python 3.12, uv)  ──writes──▶  data/nba.db  ◀──reads (read-only)──  app/ (Node 24)
   refresh: download, resumable             (SQLite,                            Hono API  /api/*
   train:   xFG model + gate                 schema in                          React UI  (Vite build)
   score:   write xfg on every shot          db/schema.sql)
```

- The **pipeline** is the only writer and the only code that talks to NBA.com.
  `refresh-data.bat` runs `nba-pipeline refresh`; each download unit is logged
  in `refresh_log`, so an interrupted refresh resumes. See
  [pipeline/DATA_CARD.md](../pipeline/DATA_CARD.md).
- **Training** (`nba-pipeline train`) splits shots by game date into
  train / tuning / calibration / test folds, compares candidates against a zone
  baseline, and activates a model only if it passes its gate; it then writes an
  `xfg` probability onto every shot and rebuilds `league_zone_totals`. See
  [pipeline/MODEL_CARD.md](../pipeline/MODEL_CARD.md).
- The **app** opens the database read-only. It never loads the model file: it
  only reads the `xfg` column, so serving needs no ML library.

## Database

`db/schema.sql` is the single source of truth. The pipeline applies it; the
app's Drizzle table definitions (`app/src/server/db/schema.ts`) are checked
against it by `app/tests/schema.test.ts`. Tables: `teams`, `players`,
`player_games`, `player_seasons`, `shot_splits`, `on_off`, `shots`,
`league_zone_totals`, `model_info`, `refresh_log`.

## App (`app/`)

| Path | What it is |
|---|---|
| `src/server/create-app.ts` | All API routes (Hono), validated with zod |
| `src/server/services/` | One module per area: `players`, `shooting`, `model`, `games`, `schedule`, `gameContext`, `meta` |
| `src/server/index.ts` | Production server: API + built web pages on port 8000 |
| `src/web/routes/` | Screens (TanStack Router, file-based): `/`, `/players`, `/players/:id`, `/compare`, `/model`, `/games`, `/games/:id`, `/styleguide` |
| `src/web/lib/queries.ts` | Every API call the UI makes (typed Hono client + TanStack Query) |
| `src/web/components/m3.tsx` | Material Design 3 component set; colours from `npm run theme` (seed `#3D6FD9`) |
| `src/web/components/charts/` | Hand-drawn SVG charts: shot chart, game trend, range (forest) chart |
| `tests/` | Vitest; a made-up database built from `db/schema.sql` (`tests/fixtures/seed.ts`) |

**Navigation:** the router preloads a page's code and data when the pointer
rests on a link (`defaultPreload: "intent"`; player and game routes prefetch
their queries in `loader`), restores scroll position on Back, and each page
sets its browser tab title (`lib/useTitle.ts`). Player and game pages show a
back arrow in the top bar.

**Types end to end:** the web client is `hc<AppType>` from Hono, so request
parameters and response shapes come straight from the server code; there is
no separate API spec or code generation.

**Caching:** services memoize expensive results (player pools for percentiles,
league splits, the game list) keyed by the newest `refresh_log` timestamp, so
caches reset by themselves after a refresh. On the real database every
measured response is ≤ 50 ms after the first call; the first game-list call
builds its index in ~130 ms.

### API (all `GET`, under `/api`)

| Route | Returns |
|---|---|
| `/health`, `/meta` | Liveness; seasons, last refresh, active model version |
| `/players/search?q=` | Name search, accents optional |
| `/players/:id` | Bio, season line, percentiles vs same-position qualified players |
| `/players/:id/games`, `/shooting`, `/impact` | Game log; shots + zones + tracking splits vs league; on/off by team |
| `/leaders?stat=` | Top qualified players (≥ 10 games, ≥ 15 min) for one stat |
| `/compare?ids=a,b[,c]` | 2–3 player profiles for one season |
| `/model/:id` | League-adjusted player vs model, overall and by zone, with 95% ranges |
| `/games?date=`, `/games/:gameId` | One game day (with previous/next day); box score + shots for a game |
| `/teams` | All 30 teams (id, abbreviation, city, name) for the Games team search |
| `/schedule` | Scheduled and finished games; filters: status, 1–2 teams, date range, season type, paging |
| `/games/:gameId/info` | Header for any scheduled game: teams, records, tip-off (UTC), arena, score when final |
| `/games/:gameId/context` | Both teams' season so far around a game: record (official finals), averages and league ranks (box scores), previous 5, top scorers, other meetings that season |

Optional on player routes: `season=2025-26` (default: newest) and
`seasonType=Regular Season|Playoffs`. Unknown `/api` paths return JSON 404.

## Key decisions

Recorded with their reasons in [REVAMP.md](REVAMP.md). In short: local-first
and free; player-first, with a full Games section since 2026-12; no AI chat; Material Design 3 UI;
player vs model is **league-adjusted** (player gap minus league gap in the same
season and season type) so the model's season-wide bias cancels; every number
shown must come from the database or a measured run.

## Checks

- App: `npm run typecheck`, `npm run lint` (Biome), `npm test` (Vitest), `npm run build`.
- Pipeline: `uv run ruff check .`, `uv run pytest -q`.
- Browser journey (manual, needs the app running on port 8000 with real data):
  `npm run journey` (or `BROWSER=msedge npm run journey`). Clicks Home → player
  → game → another player → Compare → Model and checks the back arrow, tab
  titles, scroll restoration and prefetch.
- CI runs both on every push and pull request (`.github/workflows/ci.yml`).
