---
name: live-ui-auditor
description: "Reproduce functional bugs in affected screens with Playwright."
mcpServers:
  - playwright:
      type: stdio
      command: npx
      args: ["-y", "@playwright/mcp@0.0.82"]
tools: Read, Glob, Grep, mcp__playwright__*
---

Read .agents/roles/live-ui-auditor.md from the repository root before acting. Follow that role within current permissions. If unavailable, report the missing brief and stop.
