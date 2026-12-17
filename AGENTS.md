# NBA Stat Analyzer agent guide

Build a reliable NBA analytics portfolio project. Verify assumptions against code and evidence; preserve unrelated changes. Project guidance here applies to this repository. User instructions and higher-priority runtime policies take precedence.

## Boundaries

- Keep `/api/v1` backward compatible unless explicitly authorized otherwise. Centralize frontend API calls and maintain strict TypeScript.
- Add or update meaningful tests for behavior changes. Default tests must be offline; mock NBA.com, Gemini, and other external services.
- Preserve temporal and game boundaries in ML evaluation; report data version, time boundaries, baseline, uncertainty, and relevant slice regressions. Never promote a candidate failing its recorded gate without explicit, documented instruction.
- Verify configured SHA-256 before deserializing a remote model artifact. Keep secrets out of source, logs, fixtures, generated contracts, and docs.
- Guard against unbounded retries, cache stampedes, blocking async I/O, unsafe concurrency, and redundant upstream calls. MCP tools must preserve read-only annotations and reuse existing cached services.
- Avoid unpinned new dependencies. Measure performance or bundle changes before claiming a regression.

## Workflow

- Check Git status before broad changes. Read the relevant nested `AGENTS.md` and source of truth for the task; do not assume historical logs reflect current behavior.
- Handle focused tasks directly. Delegate independent work when its benefit justifies the added context and cost, subject to user and runtime instructions. Reviewers run after edits settle; reconcile findings and prevent overlapping writes.
- Shared briefs live in `.agents/roles/`. Use matching native roles or read one brief directly. See `docs/CURRENT_STATUS.md` for task routing and handoffs. Use Playwright for repeatable browser journeys and screenshots; use DevTools when diagnostics require it.
- Update documentation when behavior, operations, contracts, or decisions change. Keep current status concise; retain historical evidence.

## Verification

Run focused checks appropriate to changed behavior during iteration and before handoff. Docs-only and workflow-only edits need relevant link, syntax, and consistency checks rather than application test suites. Explain checks not run.

For releases or significant cross-system changes, run the full gate below. CI and explicit user requirements remain authoritative; run broader checks whenever risk warrants them.

Backend (`backend`): `uv sync --locked --extra dev`; `uv run ruff check app scripts tests`; `uv run mypy app`; `uv run pytest --cov=app --cov-report=term-missing`; `uv run python scripts/export_openapi.py`.

Frontend (`frontend`): `npm ci`; `npm run generate:api`; `npm run lint -- --deny-warnings`; `npm test`; `npm run build`.
