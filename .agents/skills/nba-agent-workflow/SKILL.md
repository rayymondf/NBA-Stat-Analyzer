---
name: nba-agent-workflow
description: Coordinate a multi-area NBA Analyzer task or resume a handoff between coding tools.
---

# NBA Analyzer workflow

Start from the repository root. Check current branch, revision and uncommitted files before resuming. Read the applicable AGENTS.md and only the relevant section of docs/CURRENT_STATUS.md. Follow the current request over older checkpoints.

Default to direct work. Use the task table in the guide when a specialist adds independent evidence. Read only the matching brief under .agents/roles/ when working directly. For delegation pass the trigger, expected result, relevant paths, permissions and evidence already collected. A brief grants no permissions. Never delegate the same check twice.

- For mixed UI bugs and layout concerns use live-ui-auditor once. Reuse one browser session and the visual checklist. For visual-only work use ui-design-validator.
- The implementer owns routine tests and generation. Delegate isolated regression cases separately only when useful. Review compatibility once after the schema settles.
- Keep network ingestion separate from read-only model review. Do not fetch data to answer a question about an existing report.
- Handle quick lookups and routine status updates directly. Reserve research for unresolved external questions and progress tracking for reconciling several changes.

Reconcile findings and run the checks in AGENTS.md appropriate to the change. For a requested handoff or material milestone update docs/CURRENT_STATUS.md with revision, remaining work and evidence. If read-only, return the handoff in chat. Keep credentials, chat transcripts and machine-specific paths out of the repository.
