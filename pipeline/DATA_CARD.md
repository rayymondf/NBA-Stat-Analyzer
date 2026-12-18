# Data card: `data/nba.db`

All numbers below were measured with `uv run nba-pipeline status` and direct
SQL queries on the database after the refresh of **2026-12-17 04:38 UTC**.
They change every time you refresh; re-run `status` to see current values.

## What it is

One SQLite file holding NBA player data for the current season and the two
before it. It is built only by the Python pipeline (`pipeline/`) and read only
(read-only connection) by the web app (`app/`). It is not committed to git
(`data/` is in `.gitignore`).

The table layout is defined once in [`db/schema.sql`](../db/schema.sql). The
TypeScript copy in `app/src/server/db/schema.ts` is checked against it by
`app/tests/schema.test.ts`.

## Source

Every row comes from the public stats.nba.com API, called through the
[`nba_api`](https://github.com/swar/nba_api) Python package (v1.11.4) with its
default request headers. No other source, no scraping, no manual edits.
Teams come from `nba_api`'s bundled static team list (no network call).

| Table | nba_api endpoint | Calls per season | Season types |
|---|---|---|---|
| `player_games` | `PlayerGameLogs` (all players) | 1 per season type | Regular Season, Playoffs |
| `player_seasons` | `LeagueDashPlayerStats` Base + Advanced, PerGame | 2 per season type | Regular Season, Playoffs |
| `players` | identity from `LeagueDashPlayerStats`; bio from `PlayerIndex` (active roster of the newest season) | 1 total | — |
| `shot_splits` | `LeagueDashPlayerPtShot` per bucket (4 closest-defender ranges, 6 shot-clock ranges) | 10 | Regular Season only |
| `on_off` | `TeamPlayerOnOffDetails`, Advanced, per team | 30 | Regular Season only |
| `shots` | `ShotChartDetail`, `player_id=0`, per team, `context_measure=FGA` | 30 (+1 per playoff team) | Regular Season, Playoffs |
| `schedule` | `ScheduleLeagueV2` (raw JSON: its normalized output is empty, checked 2026-12-17) | 1 | Regular Season, Playoffs |
| `teams` | `nba_api.stats.static.teams` | 0 | — |
| `league_zone_totals` | computed by the pipeline from `shots` (no API call) | 0 | both |

Preseason, All-Star and Play-In games are not fetched.

## Contents (as of 2026-12-17)

| Table | Rows |
|---|---:|
| teams | 30 |
| players | 753 (514 flagged active; bio fields present for those 514 only) |
| player_games | 65,376 |
| player_seasons | 2,099 |
| shot_splits | 15,513 |
| on_off | 3,768 |
| shots | 536,315 |
| schedule | 3,859 (added 2026-12-17: 2024-25 1,314 · 2025-26 1,315 · 2026-27 1,230, of which 835 not yet played) |

| Season | Type | Games | Dates | Shots |
|---|---|---:|---|---:|
| 2024-25 | Regular Season | 1,230 | 2024-10-22 .. 2025-04-13 | 219,527 |
| 2024-25 | Playoffs | 84 | 2025-04-19 .. 2025-06-22 | 14,377 |
| 2025-26 | Regular Season | 1,230 | 2025-10-21 .. 2026-04-12 | 219,160 |
| 2025-26 | Playoffs | 85 | 2026-04-18 .. 2026-06-13 | 14,473 |
| 2026-27 | Regular Season (in progress) | 393 | 2026-10-20 .. 2026-12-16 | 68,778 |

Shot make rate: 46.8% regular season (507,465 shots), 45.3% playoffs (28,850).
Shots by zone: Above the Break 3 165,741 · Restricted Area 150,452 · In The
Paint (Non-RA) 107,327 · Mid-Range 53,834 · Left Corner 3 30,265 · Right
Corner 3 28,065 · Backcourt 631. There are 49 distinct `action_type` values.

## Quality checks (all run on this refresh)

- **Season averages vs game logs:** for all 2,099 player-seasons, the season
  `gp` equals the number of game rows and season PPG equals the average of game
  points within 0.15. Mismatches: 0.
- **Shots vs official attempts:** shot rows per season/type vs Σ(FGA per game ×
  games) from `player_seasons`. Gaps are at most 26 shots per season/type; the
  largest relative gap is 0.038% (2026-27: 68,778 shots vs ≈68,804). The
  comparison uses per-game averages multiplied back by games played, so it is
  approximate; the cause of the small gap was not investigated further.
- **Agreement with the previous app's dataset:** the 2024-25 and 2025-26 shot
  counts (219,527 / 219,160 regular season; 14,377 / 14,473 playoffs) are
  identical to the counts recorded in the old app's `docs/MODEL_CARD.md`
  (removed in the cleanup; in git history at `0b61921`) from an independent ingestion.
- **No nulls** in shot location, zone or action type (checked: 0 nulls).
- **Unit tests** (offline, fake API): `pipeline/tests/test_transform.py`,
  `test_refresh.py`.

## How refreshing works

`uv run nba-pipeline refresh` (or double-click `refresh-data.bat`):

1. Seasons = the current season plus the two before it. A new season starts in
   October (`pipeline/nba_pipeline/seasons.py`).
2. Work is split into units (one dataset × season × season type × league or
   team). Each unit is fetched, written in its own transaction, then logged in
   `refresh_log`. A failed unit writes nothing and is not logged.
3. Past-season units already in `refresh_log` are skipped. Current-season
   units are always re-fetched (rows for that unit are deleted and replaced).
4. Calls are spaced at least 0.65 s apart; each call is retried up to 3 times.
5. After fetching, shots without an `xfg` value are scored with the active
   model, if there is one, and `league_zone_totals` is rebuilt from `shots`
   (one row per season × season type × zone; 35 rows as of 2026-12-17). The app
   reads these totals instead of adding up the whole shots table on each click.

Measured: the first full run took about 5 minutes (227 units); a second run
took about 1 minute (65 units fetched, 162 skipped).

## Known limitations

- **Schedule** (added 2026-12-17): upcoming games, tip-off times, arenas and
  team records come from NBA.com at refresh time; they do not update until the
  next refresh. Checked on adding it: every game with a box score is in the
  schedule, and for all 3,022 finished games that have box scores both final
  scores equal the summed player points; 
  the 2 finished games without box scores (2026-12-16, finished after the last
  full refresh) appear once `refresh` runs again.

- **Freshness:** data is only as new as the last refresh. The current season is
  partial.
- **Player bio** (position, height, weight, country, draft year) is filled only
  for players on the newest season's active roster; players who have left the
  league keep NULL bio fields.
- **Tracking splits and on/off** are regular season only.
- **`shot_splits`** are NBA's bucketed player-tracking summaries (no per-shot
  defender distance), so they are descriptive and are not model inputs.
- **Corrections by the NBA** to past seasons are not picked up unless you run
  `refresh --force`.
- Size on disk: about 139 MB. Most of it is the shots table storing zone and
  action names as text on every row.
