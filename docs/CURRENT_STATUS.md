# Project status

Last updated 2026-12-27. Work happens on `main` (`revamp` is kept equal to it:
`git push origin main main:revamp`); CI and CodeQL pass there (last checked at
`a4de441`).

## Where things are

The lightweight rewrite (`app/` + `pipeline/`) has replaced the old FastAPI +
React app. Phases 0–7 of [REVAMP.md](REVAMP.md) are done: data, model, API,
design system, player screens, compare and model screens, games, cleanup.

The **Games section** is done (2026-12-21, commits `afa279e` … `dfdeb0e`): league
schedule in the pipeline, Games screen with team search and filters (times in
the viewer's time zone), finished-game summary, upcoming-game preview, Recent
games on player profiles, and app-wide navigation (back arrow, tab titles,
prefetch, scroll restoration, browser journey `npm run journey`). Details in
[REVAMP.md](REVAMP.md#games-section-2026-12-17--2026-12-21).

Dependabot PR #28 (12 app dev-tool updates) was merged; `@types/node` was then
pinned back to 24 to match the Node version the app runs on, and Dependabot
now skips major `@types/node` updates (`a4de441`).

| Task | Start here |
|---|---|
| Run or set up the app | [README](../README.md) |
| Understand the code or the API | [Architecture](ARCHITECTURE.md) |
| Data questions | [pipeline/DATA_CARD.md](../pipeline/DATA_CARD.md) |
| Shot model questions | [pipeline/MODEL_CARD.md](../pipeline/MODEL_CARD.md) |
| Decisions, phase evidence, rules for the next session | [REVAMP.md](REVAMP.md) |
| **Next work: automatic updates + live scores** | [AUTO_UPDATE_PLAN.md](AUTO_UPDATE_PLAN.md) |

## Next

1. **Automatic updates:** [AUTO_UPDATE_PLAN.md](AUTO_UPDATE_PLAN.md).
   Approved by the user on 2026-12-27, including live in-game scores and the
   6 AM scheduled task. **Not started.** Begin with Step 1.
2. **Open question for the user (asked, not answered): Dependabot PRs.** Do
   nothing until the user says yes. Open on 2026-12-27:
   - Current, to test and merge one at a time: #30 (app dev, 2 updates), #23
     (app runtime: Hono and `@hono/node-server`), #21 pytest, #22 nba-api, #25
     scikit-learn, #26 pandas, #29 ruff (supersedes #24). nba-api and
     scikit-learn need the most care (downloads and the shot model: retrain
     gate).
   - For the deleted old app, to close: #12, #13, #15, #17, #19, #20
     (`frontend/`, `backend/`, Docker). Also #4, #5, #8 (actions/cache,
     docker/setup-buildx, attest-build-provenance), which the current
     workflows do not use.
   - Real for the current CI: #6 astral-sh/setup-uv v6→v7 (used in `ci.yml`).
     #7 actions/setup-python is not used by the current workflows.
3. **Optional, offered:** update or delete the out-of-date agent briefs (below).
4. **Saved idea, not started:** game predictions ("who's favoured"). Build only
   when the user asks.
5. **Phase 8 (future): free public hosting** with `data/nba.db` shipped next to
   the app. Not started.

## Data freshness

The database was last refreshed on 2026-12-17/18. Until automatic updates
exist, the user runs `refresh-data.bat`. Games after that date show
"Played · result after next refresh", and the Games page shows how old the
data is.

## Known limits

Listed with measurements in [REVAMP.md](REVAMP.md#known-issues--limits-measured)
and the data and model cards. The largest: the shot model over-predicts the
current season by about 0.9 points (cancelled in comparisons by the league
adjustment), and most shots before 2026-05-17 were used to build the model.

## Not yet updated for the rewrite

The agent role briefs in `.agents/roles/` (and their entries in `.claude/`,
`.codex/`, `.kiro/`, 35 files) still describe the old app (OpenAPI contract,
MCP tools, Parquet ingestion). Review them before relying on those agents.

## Starting a new chat

Paste this as the first message of a new Claude Code session in this folder:

> Continue the NBA Stat Analyzer project. Read `AGENTS.md`,
> `docs/CURRENT_STATUS.md`, `docs/REVAMP.md` (decisions and rules) and
> `docs/AUTO_UPDATE_PLAN.md`, then check `git status` and `git log --oneline -10`.
> The auto-update plan is approved; start Step 1, and stop for my review in
> the browser after each step. I'm not a programmer: explain plainly.
