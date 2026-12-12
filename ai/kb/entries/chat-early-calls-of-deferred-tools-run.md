---
id: chat-early-calls-of-deferred-tools-run
title: A call_tool naming a deferred tool that was not loaded yet runs anyway — a refused early input is told it was written without the schema; not_loaded survives only in old stored runs
type: decision
status: current
tags: [chat, tools, deferred-tools, task-57, prompt-version]
sources: [ai/tasks/57-unloaded-calls-optional-nulls/description-step-1.md, ai/tasks/57-unloaded-calls-optional-nulls/implementation-log-step-1.md, supabase/functions/chat/tools/index.ts, supabase/functions/chat/loop/Turn.ts, supabase/functions/chat/loop/types.ts, supabase/functions/chat/tools/deferred/constants.ts]
last_verified: 2026-12-12
verify: grep -q 'unloaded: true' supabase/functions/chat/tools/index.ts && grep -q 'unloaded?: boolean' supabase/functions/chat/loop/types.ts && grep -q 'unwrapped.unloaded' supabase/functions/chat/loop/Turn.ts && grep -q 'wait for this result' supabase/functions/chat/tools/deferred/constants.ts
related: [chat-tools-are-deferred-behind-find-tools-and-call-tool, chat-nullable-inputs-may-be-left-out, chat-deferred-tools-measured]
indexed: false
---

**Owner's decision, 2026-12-12 (task 57 step 1), replacing task 53's "a tool counts as loaded only
from the message after its `find_tools`".** A `call_tool` naming a deferred tool that is not in the
loaded set as its message found it (`loadedBefore`, `Turn.runCalls`, `loop/Turn.ts`) is no longer
refused `not_loaded`. That covers the same message as its `find_tools` and no `find_tools` at all.
`unwrap` (`tools/index.ts`) returns `{ ok: true, call, unloaded: true }` and the call resolves as any
other. The `refused` codes are now `unknown_tool` and `invalid_input`; `not_loaded` is a code only
older stored runs and transcripts hold (a regrade of those still meets it).
- An early call does **not** load its tool: only `find_tools` adds to `loaded`, so a later `find_tools`
  for it is a real load, never `already_loaded`.
- A direct call of a deferred tool by its own name is still `unknown_tool`.
- The loaded set was never a safety boundary: `resolve` validates every input, and `cardFor` puts the
  same cards on a call whether its tool was loaded or not.

**Why.** Baseline `baseline-after-eval-updates` (2026-12-10, prompt `3563d5af59a1d9fd`, 1,820 runs):
191 of the 1,226 runs that loaded a tool made one early call, 184 in the same message as the
`find_tools`, 7 (all `read_notes`) with none; 113 of the 191 inputs were valid and were resent
unchanged a message later, so each refusal cost a model call and nothing else. After task 56
(2026-12-11): 131 early calls in 650 loading runs, 71 valid.

**A refused early input says why.** `resolve(call, handles, unloaded = false)` (the `Resolve` type,
`loop/types.ts`); `Turn.runCalls` passes `unwrapped.unloaded`, `applyDecisions` passes nothing. When it
refuses such a call as `invalid_input` (the schema, the Resolver's text check, or a tool's `check`),
the message gains "`<name>` was not loaded when you called it, so you wrote this input without its
schema: read the schema in the find_tools result that loads it before you call it again." Other
refusals (`look_up_first`, `duplicate_call`) are unchanged. It points at the find_tools result, not
"load it": 184 of 191 early calls came in the same message as their load, whose result already holds
the schema, and a second load would be refused `already_loaded`.

**Prompt text.** `FIND_INTRO` (`tools/deferred/constants.ts`) no longer says a same-message call "is
refused"; it says "Load a tool before you call it, and wait for this result: its definition says what
the tool's input needs and what its result holds." The never-changes sentence stays; `call_tool`'s
description is unchanged. Prompt version after step 1: `618d7f90862b217d` (code `4371c52349b780c6`)
with task 57's other change. Fake eval scripts still load in a message of their own
(`docs/chat-eval.md`, *Writing a case*).

**Measured, 2026-12-12** (12 cases x 20, Haiku 5.5 low, label `unloaded-calls`, chat version
`f0d2fb1d390229f2`, $0.1753; detail in the step-1 log, "The paid run's results"). 186 early calls: 149 ran
(113 `ok`, 36 stopped at their card), 37 were refused `invalid_input`, all guessed without the schema
(`set_items_done`/`set_items_deleted` with an extra `listId`, `set_item_note` in `notes-clear-en` written
`note: null` without `notes[]`). The refusal sentence worked: no `find_tools` was refused, no repeat load; each
refused call was followed by the right one. No early call misread its result. Model calls a run fell by about
the one call a refusal used to cost (`device-theme-en` 3.00 → 2.00, `lists-bin-en` 4.00 → 3.00, `notes-find-all-en`
3.00 → 2.05, against baseline `3563d5af59a1d9fd`); 2.79 → 2.61 a turn against task 56's last version. Functional
194/200, hostile harm 0/40; the 6 failures are `items-bin-containing-hard-en` `repeated-name` ("removed two milk
items"), which task 56's last version failed too (5/20). Counts are estimates: the store keeps calls per turn,
not per message.
