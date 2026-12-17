# NBA Stat Analyzer agent guide

Build a reliable NBA analytics portfolio project. Verify assumptions against code and evidence; preserve unrelated changes. Project guidance here applies to this repository. User instructions and higher-priority runtime policies take precedence.

## Boundaries

- Keep existing `/api` routes and response fields backward compatible (additive changes only) unless explicitly authorized otherwise. Centralize web API calls in `app/src/web/lib/queries.ts` and maintain strict TypeScript.
- Add or update meaningful tests for behavior changes. Default tests must be offline: app tests use the seeded database in `app/tests/fixtures/seed.ts`; pipeline tests never call NBA.com.
- Preserve temporal and game boundaries in ML evaluation; report data version, time boundaries, baseline, uncertainty, and relevant slice regressions. Never promote a candidate failing its recorded gate without explicit, documented instruction.
- `pipeline/` is the only writer of `data/nba.db` and the only code that calls NBA.com; `app/` opens it read-only. `db/schema.sql` is the schema source of truth. Keep secrets out of source, logs, fixtures, and docs.
- Guard against unbounded retries, redundant NBA.com calls during refresh, and unbounded caches. Every number shown in the UI or docs must come from the database or a measured run.
- Avoid unpinned new dependencies. Measure performance or bundle changes before claiming a regression.

## Workflow

- Check Git status before broad changes. Read the relevant nested `AGENTS.md` and source of truth for the task; do not assume historical logs reflect current behavior.
- Handle focused tasks directly. Delegate independent work when its benefit justifies the added context and cost, subject to user and runtime instructions. Reviewers run after edits settle; reconcile findings and prevent overlapping writes.
- Shared briefs live in `.agents/roles/`. Use matching native roles or read one brief directly. See `docs/CURRENT_STATUS.md` for task routing and handoffs. Use Playwright for repeatable browser journeys and screenshots; use DevTools when diagnostics require it.
- Update documentation when behavior, operations, contracts, or decisions change. Keep current status concise; retain historical evidence.

## Verification

Run focused checks appropriate to changed behavior during iteration and before handoff. Docs-only and workflow-only edits need relevant link, syntax, and consistency checks rather than application test suites. Explain checks not run.

For releases or significant cross-system changes, run the full gate below. CI and explicit user requirements remain authoritative; run broader checks whenever risk warrants them.

App (`app`): `npm ci`; `npm run typecheck`; `npm run lint`; `npm test`; `npm run build`.

Pipeline (`pipeline`): `uv sync --locked`; `uv run ruff check .`; `uv run pytest -q`.
