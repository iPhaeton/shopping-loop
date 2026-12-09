---
id: chat-verbose-log-is-local-only
title: CHAT_VERBOSE prints every model call's input and output to the edge runtime's console, the one exception to the chat function's never-log rule, and only on the local stack by the owner's choice
type: decision
status: current
tags: [chat, logging, privacy, edge-functions, local]
sources: [ai/tasks/39-chat-verbose-log/description-step-1.md, ai/tasks/53-chat-deferred-tools/description-step-5.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-5.md, ai/tasks/54-chat-eval-planted-text-reach/implementation-log-step-2.md, supabase/functions/chat/adapters/verbose/index.ts, supabase/functions/chat/index.ts]
last_verified: 2026-12-09
verify: grep -q 'settings.supabaseUrl === LOCAL_SUPABASE_URL' supabase/functions/chat/adapters/verbose/index.ts && grep -q '^CHAT_VERBOSE = "env(CHAT_VERBOSE)"' supabase/config.toml && grep -q 'verboseOn(settings)' supabase/functions/chat/index.ts && grep -q 'SUMMARIZED_THINKING' supabase/functions/chat/adapters/anthropicMessages/constants.ts && grep -q 'verboseOn(settings)' supabase/functions/chat/adapters/anthropic.ts
related: [edge-functions-local-dev-loop, chat-eval-is-the-owners-paid-run, chat-quarantined-model-reads-typed-text-the-main-model-never-sees, chat-model-sees-handles-never-text-or-ids]
indexed: false
---

Everywhere else the `chat` function never logs what a user or a model said (see the "Never log"
comments in `chat/loop/index.ts` and `chat/tools/quarantined/index.ts`). `CHAT_VERBOSE=1` (or
`true`, any case) is the one exception: one block per model call. For the main model: what the call
adds (user message, context block, tool results), the streamed text, each tool call with its
arguments, and a stop line with tokens, cost and time. For the quarantined model: the rendered rows
and question, and its answer. Handles appear as the models wrote them (`⟦L1⟧`), never swapped for
names. It is a wrapper around `ModelAdapter` (`verboseAdapter`), so the turn loop is untouched.

**Local only, the owner's choice (2026-11-13).** On the local stack the blocks hold list names, item
titles, people's names and emails. `verboseOn` ignores the flag unless `SUPABASE_URL` is
`LOCAL_SUPABASE_URL`, the fake adapter's guard, because cloud function logs stay on Supabase's
servers. The owner rejected "local and staging", and rejected sending debug events to the app's
console. Do not widen either. Unset, empty, `0` and `false` are off; anything else not `1`/`true`
makes `readSettings` return null, so the request gets `chat_not_configured`.

**Using it.** `CHAT_VERBOSE=1 sh scripts/run-db/run_db.sh <fake|claude-haiku-5-5|…>` (the script
echoes `verbose=…`; the variable reaches `supabase start` through `[edge_runtime.secrets]`), then
`docker logs -f supabase_edge_runtime_shopping-list`. Turning it off needs another `stop` and
`start` without the variable.
**The owner's `.env` sets `CHAT_VERBOSE=true`** (never edit it), which `config.toml` passes on through
`env(CHAT_VERBOSE)`, so the log is on after any restart, `sh scripts/run-db/run_db.sh fake` included,
whose echo then wrongly says `verbose=0`. Check `docker exec supabase_edge_runtime_shopping-list printenv
CHAT_VERBOSE`, not the echo (2026-12-09). Measured 2026-11-13: the runtime passes ANSI colour through, prefixes
`[Info] ` to the first line of each `console.log` only and adds a blank line after it; each block is
one `console.log`, so it stays whole.

**Thinking summaries (task 53 step 5, 2026-12-07).** With the log on, the Anthropic adapter's
main-model request also carries `thinking: {type:'adaptive', display:'summarized'}`
(`SUMMARIZED_THINKING`, `adapters/anthropicMessages/constants.ts`), because Haiku 5.5 returns thinking
blocks with empty text by default. `display` changes only what comes back (Claude API docs), not the
thinking or the billing; the raw reasoning is never returned. The block prints the summaries as a
`◂ thinking` section before the streamed text (`CallAnswer.thinking`, `thinkingOf`). Every other
request is byte-identical to before, and the quarantined model's ask is unchanged. Side effects: with
the log on, the device's transcript holds the summaries (more bytes), and `CHAT_VERBOSE` is not in the
eval's settings hash, so verbose runs pool with non-verbose runs of the same code. Measured
2026-12-07: 15 of 36 main-model calls at effort low carried a summary; the model often does not think
at low effort.

**The eval and smoke scrapers.** `scripts/chat-eval.mjs` (`logLines`) and `scripts/chat-smoke.mjs`
read the same `docker logs`. No block header or closing line contains `chat call N:`, `chat
quarantined call`, `chat (call|turn|usage|tool)` or `chat <provider>:<model>: `, so they ignore the
blocks: the fake self-test ended `SELF-TEST OK` with verbose on and off. A model's own text inside a
block could still contain such a phrase and chat-smoke's regex is unanchored, so keep verbose off
for runs whose notes matter.

**CPU.** Over one full fake self-test, verbose on logged 5 "CPU time soft limit reached" lines, off
3; neither had a hard kill or `546 WORKER_LIMIT`
([the per-worker budget](chat-eval-is-the-owners-paid-run.md)).
