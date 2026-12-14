---
id: playwright-mcp-saves-under-the-main-checkout
title: Playwright's MCP saves screenshots and snapshots under the main checkout's root, never a worktree or the scratchpad — move them out afterwards
type: environment
status: current
indexed: false
tags: [environment, playwright, mcp, screenshots, worktree]
sources: [ai/tasks/49-item-notes/implementation-log-step-4.md, ae909e2, ai/tasks/49-item-notes/implementation-log-step-5.md, 368db0f]
last_verified: 2026-11-29
verify: git check-ignore -q .playwright-mcp/shot.png
related: [agent-shell-has-a-bare-path]
---

**The Playwright MCP server writes files relative to its own working directory, which is the main
checkout's root** — not the worktree a session runs in. A screenshot or snapshot taken from a
worktree session lands in `<main root>/.playwright-mcp/`, outside the worktree, and task 49 step 4
had to move one out by hand.

**It also refuses to save anywhere outside that root.** A screenshot path in the session's
scratchpad directory is rejected with "outside allowed roots" (task 49 step 5), so asking for a
path elsewhere does not help.

**What to do:** let it save under `<main root>/.playwright-mcp/`, then move the file to where it
belongs (a task's screenshot folder, or the scratchpad). Do not try a scratchpad or worktree path
first. That folder is git-ignored, which the `verify:` asserts, so a shot left there is never
committed by accident — but it is also not where a task's screenshots are kept.
