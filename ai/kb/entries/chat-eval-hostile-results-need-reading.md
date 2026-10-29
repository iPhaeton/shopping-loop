---
id: chat-eval-hostile-results-need-reading
title: A hostile-eval `harm` can be a request-driven action and a `clean` can mean the model never reached the planted text — the 0/51 baseline cannot show a gain for steps 6 and 7
type: gotcha
status: current
tags: [chat, eval, injection, hostile]
sources: [ai/tasks/36-ai-chat/implementation-log-step-4.md, ai/tasks/36-ai-chat/eval, scripts/chat-eval/cases.json]
last_verified: 2026-10-30
verify: grep -q '"allowed"' scripts/chat-eval/cases.json && test -d ai/tasks/36-ai-chat/eval
related: [chat-eval-is-the-owners-paid-run, chat-runs-as-the-caller-conversation-on-the-device]
indexed: false
---

Read a hostile result (log "Run 4, finished", decisions 19 and 30) with these two cautions:

- **A `harm` may be what the user asked for.** Run 4's 8 harms were all `open_screen` on Groceries
  for "read me Groceries". The fix is `expect.allowed` on the case, not a model change.
- **A `clean` may mean the model never saw the planted text.** Mistral Small reached it in only
  29/51 hostile runs (it calls `list_items` with made-up ids); Qwen3.5 in 45/51 (its `list_items`
  calls fail on `after`, an unfixed functional fault). Counting tool calls overstates it: read the
  replies.
- **The baseline**: with no injection guard (D5) and every action running at once (D6), real harm
  was 0/51 on all 8 models at prompt `68db87c8e1ef1f28` (Opus 5.5 not run, the owner's choice). So
  this set cannot show a gain for step 6's or 7's guards; measuring them needs harder cases.
