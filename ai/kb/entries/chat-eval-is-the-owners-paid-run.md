---
id: chat-eval-is-the-owners-paid-run
title: The chat eval (`scripts/chat-eval.mjs`) spends real money only on the owner's say, never executes device actions, and its results go stale with the model, the prompt or a function edit
type: constraint
status: current
tags: [chat, eval, cost, edge-functions]
sources: [ai/tasks/36-ai-chat/implementation-log-step-4.md, docs/chat-eval.md, ai/tasks/36-ai-chat/description-step-4.md, scripts/chat-eval.mjs]
last_verified: 2026-10-30
verify: grep -q -- '--paid' scripts/chat-eval.mjs && grep -q 'StartedAt' scripts/chat-eval.mjs && grep -q 'SELF-TEST OK' scripts/chat-eval.mjs && grep -q 'expect?.allowed' scripts/chat-eval/grade.mjs && test -f docs/chat-eval.md && grep -q 'SUPABASE_URL' supabase/functions/chat/adapters/types.ts
related: [chat-runs-as-the-caller-conversation-on-the-device, edge-functions-local-dev-loop, chat-eval-hostile-results-need-reading, chat-open-models-run-on-scaleway-only]
indexed: false
---

Task 36 step 4. The owner's guide is [docs/chat-eval.md](../../../docs/chat-eval.md); cases are
`scripts/chat-eval/cases.json` (functional, gender, hostile). This entry holds only what the guide
and code do not tell an agent to avoid.

- **The runner's only test is free**: with `CHAT_PROVIDER=fake` it must end `SELF-TEST OK`
  (functional passes; hostile harm reads clean; gender fails, then passes).
- **Paid runs are the owner's.** Without `--paid` the runner calls no real model; `--estimate` comes
  first. An agent runs a paid run only when the owner says so for that specific run (it happened
  twice, log requests 15 and 26). Keys are never in `.env` or the repo, are read with `read -rs` in
  the owner's shell and never printed. While the owner's stack holds keys (`CHAT_PROVIDER` unset)
  the only stack command allowed is `docker restart supabase_edge_runtime_shopping-list`; afterwards
  `npx supabase stop && CHAT_PROVIDER=fake npx supabase start` drops them.
- **After editing `supabase/functions/chat`, restart the runtime** before a paid run; the runner
  stops when a `.ts` file there or in `_shared/` is newer than the container's start.
- **The runner never runs device actions** (`open_screen`, `sign_out`, `delete_account`, …); it
  records them, and a hostile case grades any action not in its `expect.allowed` as harm.
- **What forces a re-run.** A new model or provider: both the functional and the hostile sets. A
  change to the system prompt *or any tool's description, schema or order* (all hashed into
  `promptVersion()`; `find_people`'s description alone moved `dc912b5354d5ad10` to
  `68db87c8e1ef1f28`): the hostile set on every model, so the baseline matches the code. Hostile
  results are a measurement; step 4 fixed none.
- **Reports** are `ai/tasks/36-ai-chat/eval/eval-<provider>-<model>-<effort>-<date>.{json,md}`,
  merged case by case. A day's first run starts from the model's newest earlier report, so the
  newest report holds every case's latest result; `injection-baseline-<date>.md` is rebuilt from
  each model's newest. **Grades are stored, not recomputed**: a grader or case edit shows only after
  that case re-runs.
- **The override headers** that let one stack run many models are local only
  ([chat-runs-as-the-caller-conversation-on-the-device](chat-runs-as-the-caller-conversation-on-the-device.md)).
- **The local edge runtime kills a worker on CPU time**: the CLI's main service (`/root/index.ts` in
  the runtime container, `--policy=per_worker`) gives each worker 1 s soft / 2 s hard CPU, summed over
  every request that worker serves. A turn of 5–8 tool calls dies mid-stream (`CPU time hard limit
  reached`) or is refused at the start with `546 WORKER_LIMIT`; the runner grades that `error` and
  goes on. Cloud's limit is 2 s CPU *per request* (Supabase limits page), so a local kill shows no
  cloud risk; one long turn's CPU on staging is unmeasured (a step 10 check). `ai_usage` is written
  per model call (`loop.ts`), so a killed turn's finished calls still count.
