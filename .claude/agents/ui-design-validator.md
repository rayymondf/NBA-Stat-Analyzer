---
name: ui-design-validator
description: "Measure layout and accessibility issues on affected screens."
mcpServers:
  - playwright:
      type: stdio
      command: npx
      args: ["-y", "@playwright/mcp@0.0.82"]
tools: Read, Glob, Grep, mcp__playwright__*
---

Read .agents/roles/ui-design-validator.md from the repository root before acting. Follow that role within current permissions. If unavailable, report the missing brief and stop.
