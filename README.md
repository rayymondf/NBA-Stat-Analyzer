# NBA Stat Analyzer

A small, fast NBA analytics app that runs on your own computer. Look up any
player's season, shot chart, game log and on/off impact; compare 2–3 players
side by side; see whether a player makes more shots than an average NBA shooter
would on the same shots; and browse game box scores.

Two parts:

- **`pipeline/`** (Python, offline): downloads NBA.com data into one SQLite
  file, `data/nba.db`, and trains the shot model (xFG).
- **`app/`** (TypeScript): reads that file, read-only, and serves the API and
  the web pages at http://localhost:8000. It never calls NBA.com itself.
  Only player photos are loaded by your browser from NBA.com's image server.

## First-time setup (Windows)

1. Install **Node.js 24** (https://nodejs.org) and **uv**
   (https://docs.astral.sh/uv/getting-started/installation/).
2. In PowerShell, in this folder, run `.\setup.ps1`.
3. Double-click **`refresh-data.bat`** to download the NBA data. The first run
   takes a while; if it stops, run it again and it continues where it stopped.
4. Train the shot model once (optional; the Model screen needs it):
   `cd pipeline` then `uv run nba-pipeline train`.

## Everyday use

| To… | Do this |
|---|---|
| Start the app | Double-click **`start-app.bat`**. The browser opens http://localhost:8000. Close the window to stop it. |
| Get the newest games | Double-click **`refresh-data.bat`**, then reload the page. |
| Retrain the shot model | `cd pipeline` then `uv run nba-pipeline train`. A new model only replaces the old one if it passes its quality check. |
| See what's in the database | `cd pipeline` then `uv run nba-pipeline status` |

## What's in the app

- **Home:** player search, league leaders, next games and latest results, data freshness.
- **Players → player page:** season averages with percentiles against players
  at the same position; tabs for shooting (shot chart, zones, defender
  distance, shot clock), game log, and on/off impact. A Recent games card links
  to the player's last 5 games and the team's next game.
- **Compare:** 2–3 players side by side for one season.
- **Model:** a player's shot-making compared with the shot model,
  league-adjusted, with a 95% range and a plain-language reading.
- **Games:** upcoming games and final scores with a team search and filters
  (status, dates, season type), times in your time zone. A finished game has a
  summary (game leaders, team comparison, each team's season so far), box
  scores and shot charts; an upcoming game shows key players, both teams'
  season so far and earlier meetings. No predictions.

## For developers

```
cd app
npm run dev          # dev server with hot reload, http://localhost:8000
npm run typecheck && npm run lint && npm test && npm run build

cd pipeline
uv run ruff check . && uv run pytest -q
```

Tests are offline: the app's tests build a small made-up database from
`db/schema.sql`; the pipeline's tests do not call NBA.com. CI
(`.github/workflows/ci.yml`) runs the same checks.

## Documentation

- [Architecture](docs/ARCHITECTURE.md): how the parts fit, the API, design decisions.
- [Data card](pipeline/DATA_CARD.md): where every table comes from, counts, checks, limits.
- [Model card](pipeline/MODEL_CARD.md): how the shot model is trained and evaluated, known issues.
- [Rewrite log](docs/REVAMP.md): decisions and phase-by-phase evidence for this version.
- [Current status](docs/CURRENT_STATUS.md): what's done and what's next.

The previous FastAPI + React version (`backend/`, `frontend/`) was removed in
the cleanup phase; it is still in git history (last present in commit
`0b61921`).

## License

See [LICENSE](LICENSE).
