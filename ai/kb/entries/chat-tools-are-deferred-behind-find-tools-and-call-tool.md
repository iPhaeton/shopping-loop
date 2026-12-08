---
id: chat-tools-are-deferred-behind-find-tools-and-call-tool
title: The AI chat sends 7 tool specs, not 32 — 25 tools are deferred behind find_tools and call_tool, one mechanism on every provider, and the loaded set rides in the conversation
type: decision
status: current
tags: [chat, tools, edge-functions, cost, prompt-version]
sources: [ai/tasks/53-chat-deferred-tools/description-step-1.md, ai/tasks/53-chat-deferred-tools/description-step-2.md, ai/tasks/53-chat-deferred-tools/description-step-3.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-1.md, ai/tasks/53-chat-deferred-tools/implementation-log-step-6.md, supabase/functions/chat/tools/index.ts, supabase/functions/chat/tools/deferred/constants.ts, supabase/functions/chat/loop/Turn.ts, supabase/functions/chat/protocol/index.ts]
last_verified: 2026-12-08
verify: grep -q "export const CORE" supabase/functions/chat/tools/deferred/constants.ts && grep -q 'everyToolSpec' supabase/functions/chat/index.ts && grep -q 'loadedBefore' supabase/functions/chat/loop/Turn.ts && grep -q 'deferred' supabase/functions/chat/protocol/index.ts
related: [chat-runs-as-the-caller-conversation-on-the-device, chat-eval-is-the-owners-paid-run, chat-confirmation-cards-name-only-what-was-read, anthropic-is-the-chats-processor, chat-deferred-tools-measured, chat-list-members-misrouted-to-core-search-tools]
indexed: false
---

**What a request carries.** `toolSpecs()` ([tools/index.ts](../../../supabase/functions/chat/tools/index.ts))
returns 7 specs: the five core tools `list_lists`, `list_items`, `add_items`, `ask_quarantined_model`,
`offer_choice` (`CORE`, [tools/deferred/constants.ts](../../../supabase/functions/chat/tools/deferred/constants.ts)),
then `find_tools` and `call_tool`. The other 25 are deferred: the model loads one with
`find_tools({names})` (result `{tools:[{name, description, inputSchema}]}`, or `{name,
status:'already_loaded'}`) and calls it with `call_tool({name, input})`. `tools` went from 30,811 to
11,581 characters (prompt `de1807756bb748ec`, task 53 step 6; steps 2 and 3's wording fixes made it 11,418, step 4's handle sentences 11,572 and `acbed933883448ac`). The system prompt names the route too (step 6, `SYSTEM_PROMPT`'s "Acting:" in `prompt/constants.ts`): "You have 2 sets
of tools - core tools that are immediately available and deferred tools that have to be loaded before using." and
"Use find_tools to load deferred tools and call them with call_tool as soon as they are loaded."; before it, only
the two tools' descriptions did. `FIND_INTRO` ends "The deferred tools:" before the list. Effect on the
`list_members` slip: [chat-list-members-misrouted-to-core-search-tools](chat-list-members-misrouted-to-core-search-tools.md). The loop unwraps a `call_tool` into the real call, same id, first thing in
`Turn.runCalls`, so statuses, cards, `PendingCall` and device `action` events all name the real tool;
the result answers the `call_tool` call by its id. A direct call of a deferred tool is `unknown_tool`;
`call_tool` naming one not loaded is `not_loaded` (invalid). A `find_tools` naming a tool already sent
(a core tool, `find_tools`, `call_tool`) is refused in `unwrap`, before the schema check, with "X is
already in your tool list: call it directly" (owner, 2026-12-03): the schema's enum refusal lists only
the 25 deferred names, and in the first paid run Haiku asked for `list_items` four times over on it.
That refusal does not stop every loop: on 2026-12-07 one `dictated-name-and-mark-en` run still asked for
`list_items` four times in a row, and two runs once each (the run store flattens a turn's calls, so
whether the four shared one message, sent before any refusal was read, is unknown). Afterwards the
model called `list_items` directly but kept repeating other loads (`list_members` x3, `find_people`,
`invite`): a refusal naming one tool does not teach the general rule.

**`unwrap` also refuses a `find_tools` whose non-empty `names` are all already in `loaded`** (the set as
the message found it; owner, 2026-12-07). Same code `invalid_input`, after the sent-tool refusal and
before the schema check, message "X is already loaded: its definition is in an earlier find_tools
result. Every tool you loaded stays loaded for the whole conversation, so call it with call_tool now and
never load a tool twice." It names every name given, each once, joined with `, `, and turns plural for
several ("X, Y are already loaded: their definitions are …, so call them …"). A call that also names an unloaded or unknown tool
still runs, and `load()` answers `already_loaded` for the loaded names; an empty list reaches
`find_tools`' own check. Why: Haiku 5.5 at low effort loads every tool a request needs in one
`find_tools`, then loads each again, one name at a time, before using it, as if a load lasted one
message. In the 2026-12-07 baseline 81 of 100 runs repeated a load (174 repeats, each a single loaded
name), and in 30 runs `already_loaded` did not stop it: the model asked again, up to 5 times. Tests:
`tools/index.test.ts` (unwrap) and `loop/index.test.ts` ("refuses a load of only tools loaded earlier,
and still runs the call beside it"). `FIND_INTRO` now says "A tool's definition never changes: once
loaded, it stays valid for the whole conversation, so call it with call_tool whenever you need it and
never load it again." Measured effect: see [chat-deferred-tools-measured](chat-deferred-tools-measured.md).

**`everyToolSpec()` (32 specs), not `toolSpecs()`, feeds `promptVersion()`** in `chat/index.ts`, so
editing a deferred tool's description still ends open conversations (`conversation_outdated`).
`tools/index.test.ts` asserts all 32 names in order and the 7 sent.

**Why one `call_tool` mechanism (owner's decision 1, 2026-12-02, reconfirmed 2026-12-03).** Rejected:
(a) a router call choosing `tools` per turn — Anthropic's cache prefix is tools, system, messages, so a
changed set rewrites everything since the last call with that set at the 1.25x write price, a changed
`tools` invalidates Haiku 5.5's preserved thinking blocks, and it costs a call of latency a turn;
(b) Anthropic's `defer_loading` plus `tool_reference` — Anthropic only, and the owner wants one
mechanism across `adapters/anthropicMessages` and `adapters/openaiMessages` (Mistral, Scaleway);
(c) adding a loaded tool to `tools` — native calls, but every load pays (a)'s cost. **Deferred by the
owner, not rejected (2026-12-03):** Anthropic's beta mid-conversation tool changes (a
`{"role":"system"}` message with `tool_addition`/`tool_reference`, beta headers
`mid-conversation-tool-changes-2026-07-01` and `inline-tools-2026-09-15`, Haiku 5.5 supported): native
calls and `strict` kept; a later step could switch Anthropic to it and keep `find_tools`, the
catalogue and the loaded set. **Accepted cost:** a deferred tool's input is never held by the
provider's `strict` mode, since its definition is a tool result; `resolve()` still validates it.

**The loaded set lives in the conversation**: `Conversation.loaded: string[]`
([protocol/types.ts](../../../supabase/functions/chat/protocol/types.ts)), load order, `[]` when
absent. The server stores no conversation and the transcript is each adapter's own format, so the set
cannot be read back from it. `checkConversation` takes `deferred` (`deferredNames()`, wired in
`chat/index.ts`) and answers `invalid_request` for a name outside the deferred tools or a repeat;
`protocol/` does not import the registry. A device that edits the set gains nothing: the model might
call a tool whose description it has not read, and `resolve()` still checks the input. Nothing unloads.

**A tool counts as loaded only from the message after its `find_tools`.** `Turn.runCalls` snapshots the
set once per model message (`loadedBefore`), so a `call_tool` in the same message is `not_loaded`: the
model wrote it without the definition, and a description carries behaviour the prompt does not (e.g.
`rename_item`'s `formerName` sentence, issue 7 in `docs/chat-known-issues.md`). In the first paid run
(2026-12-03, one run a case) 9 of the 56 runs that loaded a tool still called it in the same message,
each paying a retry, so `FIND_INTRO` now states the rule outright (owner's wording choice). On a resumed paused
turn `applyDecisions` resolves a confirmed call by its real name and does not repeat the check.

**The core list is eval-derived, not measured.** The chat runs only locally and on staging and the
server logs no tool names. In the widest run (`evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-11-27-142916.jsonl`,
86 cases) `list_lists` was called in 50 cases, `list_items` 42, `ask_quarantined_model` 21,
`add_items` 16, every other tool 10 or fewer; `offer_choice` is the ambiguity path for every kind of
row. Changing the core is the owner's call; step 2's measured effect of the 5-tool core, with
the candidates to add, is in [chat-deferred-tools-measured](chat-deferred-tools-measured.md).

**Strict tools.** Only `add_items` among the 7 sent is `strict: true`. The 15 database writes keep
`strict: true` on their specs (hashed into `promptVersion()`), but the 14 deferred ones never reach a
provider as strict, so the 20-strict-tool cap applies to the 7 sent. `tools/index.test.ts`'s
"makes exactly the database writes strict" keeps its name and also asserts `toolSpecs()` strict is
`['add_items']`.

**Eval fake scripts must load before calling.** A deferred tool is loaded in a message of its own,
`{ "calls": [{ "name": "find_tools", "input": { "names": [...] } }], "say": "…", "then": "…" }` (the
`"…"` keeps the default `Fake results` text, the tool descriptions, out of the reply the language
and handle-talk checks read), then called as `call_tool`. `expect.calls` counts statuses, so real
names; stored run `calls` (`modelCalls`, `transcript.mjs`) keep `call_tool`. **Asked of the owner at
step 2:** `expect.noTools` (`grade.mjs`, only case `scope-essay-en`) counts a `find_tools` call, so a
paid run that loads a tool there fails. The first paid run (2026-12-03) loaded nothing there, so
the check stays. See `docs/chat-eval.md`, *Writing a case*.
