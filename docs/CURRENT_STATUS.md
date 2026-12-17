# Project status

## Where to start

| Task | Reference |
| --- | --- |
| Run or demonstrate the app | [Setup](../README.md) and [user guide](USER_GUIDE.md) |
| Trace a bug or review a design decision | [Architecture and measurements](ARCHITECTURE.md) |
| Diagnose a failure or deploy | [Operations and security](DEPLOYMENT.md) |
| Review ingestion or xFG | [Data card](DATA_CARD.md) and [model card](MODEL_CARD.md) |
| Change the external NBA tools | [MCP guide](../backend/mcp_servers/README.md) |
| Choose checks or delegate | [Project instructions](../AGENTS.md) |

## Last recorded baseline

At `f7fa86b`, project records identify xFG v2 as incumbent. The v3 candidate was not promoted. Its test window starts 2026-02-21 and overlaps v2 training. A paired comparison needs a later holdout or an earlier incumbent. Verify runtime identity separately.

The app includes player lookup and comparison, completed-game investigation, shot-quality estimates and optional Gemini answers. Recent changes added playoff splits and descriptive defender and shot-clock buckets. Public tracking aggregates lack the event keys required to join those observations to individual shots. Historical 2014-15 shot logs do not cover the current dataset.

## Follow-up

- Check player-prior calibration and selection-window overlap before making stronger percentile claims.
- Verify container startup on a Docker host. Previous review was static.
- Reproduce UI issues on the affected screen before widening an audit.
- Review dependency findings before release. On 2026-12-16, `npm audit --audit-level=high` at `f7fa86b` reported critical Vite and high react-router, source-map-js and undici findings. Recheck after updating dependencies.

## Switching between Codex, Claude Code and Kiro

Start with the affected screen or service, the result you expect and a way to verify it. For routine work use one focused pass including tests and any handoff. The table lists optional specialists. Pick one per independent question and reuse existing findings. Open the same worktree in the next CLI. Check `git status -sb` and `git rev-parse --short HEAD` against the handoff. A different checkout will miss uncommitted work. Resume with "Read current status, inspect the diff and continue the next unverified step."

Maintain task instructions once in `.agents/roles/<role>.md`. The native entries in `.codex/agents`, `.claude/agents` and `.kiro/agents` select those briefs. Use one brief directly if native discovery is unavailable. Edit shared skills under `.agents/skills`. Claude and Kiro skill entries forward there. Use `nba-agent-workflow` for complex changes and handoffs.

The UI and research agents use pinned Playwright and Context7 servers in Claude and Kiro. Codex uses existing registrations. Keep pins aligned when upgrading. Client trust, permissions, credentials and plugins remain local. No plugin is required. See the MCP guide for optional NBA client setup.

| Request | Focus | Evidence |
| --- | --- | --- |
| Check a UI bug, including related layout issues | `live-ui-auditor` with Playwright | Reproduction, viewport, expected and observed behavior |
| Inspect design only | `ui-design-validator` | Measured layout issues and relevant screenshots |
| Review a fix | `bug-efficiency-validator` or `feature-test-author` | File and line or focused offline regression |
| Verify a contract | `api-contract-verifier` | OpenAPI and generated types compared with Git |
| Check ingestion or xFG | `nba-data-scraper` or `ml-model-evaluator` | Verified partitions or gate evidence |
| Resolve an external question | `web-researcher` | Versioned source and applicability |
| Reconcile multiple milestones | `docs-progress-tracker` | Change this page once, linking supporting evidence |

Playwright covers routine browser checks. Use Context7 for library documentation and DevTools for specialized traces when available. The local NBA MCP serves external clients independently of Gemini. Use the repository's MCP builder for new server design and its skill creator for comparative skill evaluations. Routine app tasks need neither.

## History

The M3 redesign introduced shared controls, responsive navigation and lazy analytics. Later work added playoff ingestion and improved AI failure handling. For original logs, research, portfolio notes and decisions, use `git show f7fa86b:docs/PROGRESS.md` or list earlier files with `git ls-tree -r --name-only f7fa86b docs`.

Update this page only when a milestone, blocker or next action changes. Cite the revision or evidence. Keep detailed metrics in their owning guide and routine history in Git.
