# Project status

Last updated 2026-12-17. The rewrite was merged into `main` (fast-forward to `2b12ee6`); CI and CodeQL pass there.

## Where things are

The lightweight rewrite (`app/` + `pipeline/`) has replaced the old FastAPI +
React app. Phases 0–7 of [REVAMP.md](REVAMP.md) are done: data, model, API,
design system, player screens, compare and model screens, games, cleanup.

| Task | Start here |
|---|---|
| Run or set up the app | [README](../README.md) |
| Understand the code or the API | [Architecture](ARCHITECTURE.md) |
| Data questions | [pipeline/DATA_CARD.md](../pipeline/DATA_CARD.md) |
| Shot model questions | [pipeline/MODEL_CARD.md](../pipeline/MODEL_CARD.md) |
| Decisions, phase evidence, rules for the next session | [REVAMP.md](REVAMP.md) |

## Next

- **Phase 8 (future): free public hosting** with `data/nba.db` shipped next to
  the app. Not started.

## Known limits

Listed with measurements in [REVAMP.md](REVAMP.md#known-issues--limits-measured)
and the data and model cards. The largest: the shot model over-predicts the
current season by about 0.9 points (cancelled in comparisons by the league
adjustment), and most shots before 2026-05-17 were used to build the model.

## Not yet updated for the rewrite

The agent role briefs in `.agents/roles/` (and their entries in `.claude/`,
`.codex/`, `.kiro/`) still describe the old app (OpenAPI contract, MCP tools,
Parquet ingestion). Review them before relying on those agents.
