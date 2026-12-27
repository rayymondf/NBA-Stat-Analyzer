# Plan: the app keeps itself up to date (approved, not started)

Approved by the user on 2026-12-27, including live in-game scores and the
6 AM scheduled task. **Not implemented yet.** Build it step by step; after each
step: tests, screenshots, docs, commit, push, and the user reviews in the
browser before the next step.

## Why the app looks frozen (checked 2026-12-21 / 2026-12-27)

- The app only shows what is in `data/nba.db`. Nothing updates the file unless
  the user double-clicks `refresh-data.bat` (`uv run nba-pipeline refresh`).
- Last download: 2026-12-17/18 (`refresh_log`: current-season units
  2026-12-17 04:37–04:38 UTC, schedule 2026-12-18 00:16 UTC). Games, records
  and stats stop there; games after it show "Played · result after next
  refresh".
- Measured: a refresh of the current season took about 50 seconds
  (04:37:19 → 04:38:09, ~70 NBA.com calls at 0.65 s spacing). Past seasons
  are skipped once stored (`Refresher.unit`).
- The app already notices new data by itself: service caches are keyed by
  `max(refresh_log.fetched_at)` (`memoByRefresh`), so no restart is needed
  once the database changes.

## Step 1: Two kinds of update (pipeline)

- **Quick update** (about 5 calls, a few seconds): schedule, player game
  logs and season averages (regular season + playoffs) for the current season.
  Enough for Games, records, Recent games and leaders.
- **Full update** (about 70 calls, about 1 minute): the quick update plus shot
  charts, on/off impact and shooting splits. About once a day, overnight
  after games end.
- Only one update at a time (lock file next to the database; a stale lock
  from a crashed run must not block forever). Retries stay bounded; keep the
  call spacing.
- Check the SQLite journal mode: use WAL so the app keeps reading while the
  pipeline writes (the app opens the file read-only; confirm it still opens
  and reads during a write).
- Offline tests with fake NBA.com answers (as `pipeline/tests` already do).

## Step 2: The app starts updates by itself

- On app start: if the data is more than 1 hour old, run a quick update in the
  background.
- While the app runs: a quick update every 30 minutes, every 5 minutes while
  games are being played (from schedule tip-off times), and a full update
  once a day.
- `pipeline/` stays the only code that calls NBA.com and the only writer of
  `nba.db` (AGENTS.md). The app server only launches the pipeline command as a
  child process, like the .bat does. No overlapping runs, a timeout, and the
  outcome logged (never secrets).
- `refresh-data.bat` stays for a manual full update.

## Step 3: Live in-game scores

- NBA.com's live scoreboard (one small call; `nba_api` has live endpoints) is
  fetched by the pipeline during game windows and stored (new table or columns
  in `db/schema.sql`, additive). Game cards and game pages show
  "Live · Q3 5:21 · 78-74" while a game is on.
- When a game ends it switches to Final; the box score arrives with the next
  quick update.
- Check first whether the live endpoint answers from this PC (see
  memory/notes: some NBA.com endpoints blackhole requests with headers; the V2
  schedule needed `fetch_raw`).

## Step 4: Pages refresh without reloading

- The browser polls `/api/meta` (`lastRefresh`) about every minute; when it
  changes, invalidate TanStack Query so open pages reload their numbers.
- Top bar: "Updated 3 min ago", "Updating…" while a run is going, and an
  "Update now" button (rate-limited, for example once every 5 minutes). This
  needs a new additive endpoint (for example `POST /api/refresh` and a status
  field in `/api/meta`); existing routes and fields stay unchanged.
- The stale-data banner on Games goes away by itself once data is fresh.

## Step 5: 6 AM scheduled task (approved)

- One script (for example `schedule-refresh.ps1`) creates a Windows Task
  Scheduler task that runs a full update every morning at 6 AM if the PC is
  on, even when the app is closed; a matching option removes it. Explain to the
  user how to remove it. No admin rights if possible (per-user task).

## Checks for each step

- Offline tests: quick vs full contents, the lock prevents double runs,
  game-window timing, browser auto-refresh.
- Real run on the user's data: measure update times; confirm scores and
  records match the schedule (as done for the Games plan).
- Phone and desktop screenshots (light and dark), `npm run journey`, docs
  updated, commit and push to `main` and `revamp`, user review in the browser.
