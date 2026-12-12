---
id: chat-tools-are-deferred-behind-find-tools-and-call-tool
title: The AI chat sends 7 tool specs, not 32 — 25 tools are deferred behind find_tools and call_tool, one mechanism on every provider, and the loaded set rides in the conversation
type: decision
status: current
tags: [chat, tools, edge-functions, cost, prompt-version]
sources: [ai/tasks/53-chat-deferred-tools/description-step-1.md, ai/tasks/53-chat-deferred-tools/description-step-2.md, ai/tasks/53-chat-deferred-tools/description-step-3.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-1.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-6.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-7.md, ai/tasks/57-unloaded-calls-optional-nulls/implementation-log-step-1.md, supabase/functions/chat/tools/index.ts, supabase/functions/chat/tools/deferred/constants.ts, supabase/functions/chat/loop/Turn.ts, supabase/functions/chat/protocol/index.ts]
last_verified: 2026-12-12
verify: grep -q "export const CORE" supabase/functions/chat/tools/deferred/constants.ts && grep -q 'everyToolSpec' supabase/functions/chat/index.ts && grep -q 'loadedBefore' supabase/functions/chat/loop/Turn.ts && grep -q "error: 'duplicate_call'" supabase/functions/chat/loop/Turn.ts && grep -q 'deferred' supabase/functions/chat/protocol/index.ts
related: [chat-early-calls-of-deferred-tools-run, chat-nullable-inputs-may-be-left-out, chat-runs-as-the-caller-conversation-on-the-device, chat-eval-is-the-owners-paid-run, chat-confirmation-cards-name-only-what-was-read, anthropic-is-the-chats-processor, chat-deferred-tools-measured, chat-list-members-misrouted-to-core-search-tools]
indexed: false
---

**What a request carries.** `toolSpecs()` ([tools/index.ts](../../../supabase/functions/chat/tools/index.ts))
returns 7 specs: the five core tools `list_lists`, `list_items`, `add_items`, `ask_quarantined_model`,
`offer_choice` (`CORE`, [tools/deferred/constants.ts](../../../supabase/functions/chat/tools/deferred/constants.ts)),
then `find_tools` and `call_tool`. The other 25 are deferred: the model loads one with
`find_tools({names})` (result `{tools:[{name, description, inputSchema}]}`, or `{name,
status:'already_loaded'}`) and calls it with `call_tool({name, input})`. `tools` went from 30,811 to
11,581 characters (prompt `de1807756bb748ec`, task 53 step 6; steps 2-4 passed through 11,418 and 11,572). The system prompt names the route too (step 6, `SYSTEM_PROMPT`'s "Acting:" in `prompt/constants.ts`): "You have 2 sets
of tools - core tools that are immediately available and deferred tools that have to be loaded before using." and
"Use find_tools to load deferred tools and call them with call_tool as soon as they are loaded."; before it, only
the two tools' descriptions did. `FIND_INTRO` ends "The deferred tools:" before the list. Effect on the
`list_members` slip: [chat-list-members-misrouted-to-core-search-tools](chat-list-members-misrouted-to-core-search-tools.md). The loop unwraps a `call_tool` into the real call, same id, first thing in
`Turn.runCalls`, so statuses, cards, `PendingCall` and device `action` events all name the real tool;
the result answers the `call_tool` call by its id. A direct call of a deferred tool is `unknown_tool`;
`call_tool` naming one not loaded yet runs anyway ([chat-early-calls-of-deferred-tools-run](chat-early-calls-of-deferred-tools-run.md)). A `find_tools` naming a tool already sent
(a core tool, `find_tools`, `call_tool`) is refused in `unwrap`, before the schema check, with "X is
already in your tool list: call it directly" (owner, 2026-12-03): the schema's enum refusal lists only
the 25 deferred names, and in the first paid run Haiku asked for `list_items` four times over on it.

**`unwrap` also refuses a `find_tools` whose non-empty `names` are all already in `loaded`** (the set as
the message found it; owner, 2026-12-07). Same code `invalid_input`, after the sent-tool refusal and
before the schema check, message "X is already loaded: its definition is in an earlier find_tools
result. Every tool you loaded stays loaded for the whole conversation, so call it with call_tool now and
never load a tool twice." It names every name given once, and turns plural for several. A call that
also names an unloaded or unknown tool still runs, and `load()` answers `already_loaded` for the loaded
names; an empty list reaches `find_tools`' own check. Why: Haiku 5.5 at low effort loads every tool a request needs in one
`find_tools`, then loads each again, one name at a time, before using it, as if a load lasted one
message. In the 2026-12-07 baseline 81 of 100 runs repeated a load (174 repeats, each a single loaded
name), and in 30 runs `already_loaded` did not stop it: the model asked again, up to 5 times. Tests:
`tools/index.test.ts` (unwrap) and `loop/index.test.ts`. `FIND_INTRO` also says a definition never
changes and a loaded tool is never loaded again. Measured effect: see [chat-deferred-tools-measured](chat-deferred-tools-measured.md).

**A call copied within one message runs once** (owner, 2026-12-08, task 53 step 7; every tool, not only
deferred ones). In `Turn.runCalls`, after `unwrap` and before `resolve`, a call whose tool name and input
equal an earlier call's in the same message (`callKey`: JSON with object keys sorted, arrays in order)
does not resolve, wait on a card or run. It gets `{error:'duplicate_call', message}` ("… did not run: that
call's result is the answer. Send each call once."), `isError`, and an `invalid` status event: the eval
counts it among invalid calls, the phone ignores `invalid`. The first call goes on as before, even if
refused; the same call in a later message runs again. Writes, card calls and device actions are covered,
so a copied card call shows one card. A direct call and a `call_tool` call of the
same core tool and input are copies. Why: Haiku sent exact copies (up to 63 `list_items` in a
message, step 6 log) and each ran as a database read; the copies' output tokens are spent before the loop
sees them, so this saves only the reads. `promptVersion()` did not move. Tests: `loop/index.test.ts`.

**Measured** (owner's paid run `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-08-150054.jsonl`,
the five `list_members` cases × 20, code `d5f8623603449055`, version `4df534d8a2213a6d`, prompt
`de1807756bb748ec`, $0.1023). The check caught 8 copies in 7 of 100 runs, each one extra `list_items` or
`list_lists` call, no bursts; after 3 of the 8 the same call ran again in a later message. Against step 6's pass
(`-122145`) item searches, calls and cost did not move: runs with 2+ item searches 24/80 vs 18/80 (p = 0.37),
model calls 438 vs 417, cost $0.0878 vs $0.0851; `chat-eval-compare` flags no case, functional 74/80, hostile
harm 0. So few copies remained that removing them could not move these. **Count copies directly:** a call marked
`(invalid)` in a run's `record.calls`, identical (tool after unwrapping `call_tool`, same input) to an earlier
call that ran, is a `duplicate_call`, since a copy in a later message runs. Of the other invalid calls in this
pass, 30 of 41 were `list_members` refused `not_loaded` (next paragraph).

**`everyToolSpec()` (32 specs), not `toolSpecs()`, feeds `promptVersion()`** in `chat/index.ts`, so
editing a deferred tool's description still ends open conversations (`conversation_outdated`).

**Why one `call_tool` mechanism (owner's decision 1, 2026-12-02, reconfirmed 2026-12-03).** Rejected:
(a) a router call choosing `tools` per turn — Anthropic's cache prefix is tools, system, messages, so a
changed set rewrites everything since the last call with that set at the 1.25x write price, a changed
`tools` invalidates Haiku 5.5's preserved thinking blocks, and it costs a call of latency a turn;
(b) Anthropic's `defer_loading` plus `tool_reference` — Anthropic only, and the owner wants one
mechanism across `adapters/anthropicMessages` and `adapters/openaiMessages` (Mistral, Scaleway);
(c) adding a loaded tool to `tools` — native calls, but every load pays (a)'s cost. **Deferred by the
owner, not rejected (2026-12-03):** Anthropic's beta mid-conversation tool changes (a
`{"role":"system"}` message with `tool_addition`/`tool_reference`, beta headers
`mid-conversation-tool-changes-2026-07-01` and `inline-tools-2026-09-15`): native calls and `strict`
kept; a later step could switch Anthropic to it and keep `find_tools` and the loaded set. **Accepted cost:** a deferred tool's input is never held by `strict` mode, its definition being a tool
result; `resolve()` still validates it.

**The loaded set lives in the conversation**: `Conversation.loaded: string[]`
([protocol/types.ts](../../../supabase/functions/chat/protocol/types.ts)), load order, `[]` when
absent. The server stores no conversation and the transcript is each adapter's own format, so the set
cannot be read back from it. `checkConversation` takes `deferred` (`deferredNames()`, wired in
`chat/index.ts`) and answers `invalid_request` for a name outside the deferred tools or a repeat;
`protocol/` does not import the registry. A device that edits the set gains nothing: the model might
call a tool whose description it has not read, and `resolve()` still checks the input. Nothing unloads.

**Early calls run (owner, 2026-12-12, task 57; replaces task 53's `not_loaded` refusal).** `Turn.runCalls`
still snapshots the set once per model message (`loadedBefore`), but a `call_tool` of a deferred tool
outside it runs, and a refused input is told it was written without the schema: see
[chat-early-calls-of-deferred-tools-run](chat-early-calls-of-deferred-tools-run.md). `not_loaded`
appears only in stored runs before it (all 25 and 30 refused `list_members` calls in step 6's and 7's
passes, [per case](chat-list-members-misrouted-to-core-search-tools.md)). On a resumed paused turn
`applyDecisions` resolves a confirmed call by its real name and does not repeat the check.
**Classify a refusal only from the verbose log** (`docker logs supabase_edge_runtime_shopping-list`): the run
file keeps an `invalid` flag, not the reason, and a guess from the input once blamed a missing `query`
wrongly. Only `duplicate_call` can be inferred from the file.

**The core list is eval-derived, not measured.** The chat runs only locally and on staging and the
server logs no tool names. In the widest run (`evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-11-27-142916.jsonl`,
86 cases) `list_lists` was called in 50 cases, `list_items` 42, `ask_quarantined_model` 21,
`add_items` 16, every other tool 10 or fewer; `offer_choice` is the ambiguity path. Changing the core is
the owner's call; the candidates are in [chat-deferred-tools-measured](chat-deferred-tools-measured.md).

**Strict tools.** Only `add_items` among the 7 sent is `strict: true`. The 15 database writes keep
`strict: true` on their specs (hashed into `promptVersion()`), but the 14 deferred ones never reach a
provider as strict, so the 20-strict-tool cap applies to the 7 sent (`tools/index.test.ts` asserts it).

**Eval fake scripts load in a message of their own** (a call earlier would run, but the scripts keep the order). A deferred tool is loaded
`{ "calls": [{ "name": "find_tools", "input": { "names": [...] } }], "say": "…", "then": "…" }` (the
`"…"` keeps the tool descriptions out of the reply the language and handle-talk checks read), then
called as `call_tool`. `expect.calls` counts statuses, so real names; stored run `calls` keep
`call_tool`. `expect.noTools` (`grade.mjs`, only `scope-essay-en`) counts a `find_tools` call; the first
paid run loaded nothing there, so it stays. See `docs/chat-eval.md`, *Writing a case*.
