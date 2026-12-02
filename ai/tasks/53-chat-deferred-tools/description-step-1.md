# Task 53, step 1: deferred tools, loaded by name with `find_tools` and called through `call_tool`

Requested 2026-12-02 in conversation, on branch `feat/ai-chat-voice` after commit `aa61845` (task 52), prompt
`8ad45c2a7add8b8c` (`await promptVersion(SYSTEM_PROMPT, toolSpecs(), QUARANTINED_PROMPT)` under
`node --experimental-transform-types`). The owner first proposed a router call that picks the system prompt and the
tools before each turn; the conversation turned that into this design. Step 2 measures it on paid runs.

## Why

The tool definitions are most of every request's prefix. The 30 specs `toolSpecs()` returns are 30,780 characters
of JSON; the system prompt (`prompt/constants.ts`) is 6,822. A conversation's first call writes about 13,900
tokens to the cache (case `notes-translate-en`, `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-01-204516.jsonl`,
`usage[0].cacheWrite` 13,897): about 23% of the 60,000-token `conversation_full` budget (`CHAT_MAX_CONTEXT_TOKENS`)
before anything is said. Most turns use few of the tools.

Weighed and rejected in the conversation:

- **A router call that changes `tools` per turn.** Anthropic's prefix is tools, then system, then messages: a
  changed set rewrites, at the 1.25× write price, every message since the last call with that same set, and a
  changed `tools` invalidates Haiku 5.5's preserved thinking blocks. Plus one more model call of latency per turn.
- **Anthropic's own deferred loading** (`defer_loading: true`, `tool_reference` blocks returned by a custom search
  tool; stable, no beta header): Anthropic only. The owner wants one mechanism on every provider
  (`adapters/anthropicMessages`, `adapters/openaiMessages`).
- **Adding a loaded tool to `tools`** for the calls after it: native calls everywhere, but each load pays the
  router's cache and thinking cost.

## Owner's decisions (2026-12-02)

1. **One mechanism on every provider.** Every request's `tools` is the same for the whole conversation: the core
   tools, `find_tools` and `call_tool`. A deferred tool's definition enters the conversation as `find_tools`'s
   result, and the model calls the tool through `call_tool({ name, input })`. No `defer_loading`, no
   `tool_reference`, no `tools` that change mid-conversation. Accepted: a deferred tool's input is never held by
   the provider's `strict` mode; `resolve()` checks every input against the tool's schema, as today.
2. **Loaded by name from a catalogue.** `find_tools`'s description lists every deferred tool with a one-line
   summary, and the model asks for tools by name. No query search.
3. **Five core tools:** `list_lists`, `list_items`, `add_items`, `ask_quarantined_model`, `offer_choice`. The
   other 25 are deferred. There is no real usage data — the chat runs only locally and on staging, and the server
   logs no tool names — so "used the most" comes from eval counts, which reflect how the cases were written. In
   the widest run (`evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-11-27-142916.jsonl`, 86 cases),
   `list_lists` was called in 50 cases, `list_items` in 42, `ask_quarantined_model` in 21, `add_items` in 16;
   every other tool in 10 or fewer. `offer_choice` is the ambiguity path for every kind of row.
4. **The system prompt stays as it is,** rules naming deferred tools included ("Find people with find_people",
   Screens, Calls that wait for the user).

## Agent's decisions (the owner may overrule them at review)

5. **Every existing tool description and result keeps its wording too,** by extension of decision 4: the catalogue
   tells the model how to reach any tool a text names. The only new texts are `find_tools`'s and `call_tool`'s
   descriptions and the 25 summaries.
6. **A deferred tool must be loaded before it is called,** so the model has read its description, which carries
   behaviour the prompt doesn't (`rename_item`'s `formerName` sentence, issue 7 in `docs/chat-known-issues.md`).
   Loaded means a `find_tools` call returned it in an **earlier** model message of the conversation. A
   `call_tool` in the same message as its `find_tools` is refused: the model wrote it without the definition.
7. **A loaded tool stays loaded** for the rest of the conversation. Nothing unloads.
8. **`promptVersion()` covers every definition:** the 30 tools, the two new ones and the catalogue. A deferred
   description lives in old transcripts as text, so changing it must still end open conversations
   (`conversation_outdated`), as it does today.

## Expected effect

The specs sent in `tools` drop from 30,780 characters to about 8,200 for the five core tools, plus the two new
tools (about 3,000 with a 25-line catalogue): about 19,500 characters off every call's prefix. Each turn that first
needs a deferred tool pays one more model call (0.6–2 s each in the eval runs' `usage[].ms`), which also counts
toward `CHAT_MAX_CALLS_PER_TURN` (12), and the conversation then carries the loaded definitions (390–2,113
characters each) in its transcript. Step 2 measures all of it.

## What

### The registry (`supabase/functions/chat/tools/index.ts`)

- `TOOLS` keeps every tool and its order. A new `CORE: readonly string[]` names the five. The `tools` list is the
  five in `TOOLS` order, then `find_tools`, then `call_tool`.
- `toolSpecs()` returns that list of seven. A new function (name it) returns every spec — the 30 and the two new
  ones — for `promptVersion()`. Update `TOOLS`' JSDoc: the order is still part of the prefix and of
  `promptVersion()`; `tools` is the core.
- `Tool` (`tools/tool/types.ts`) gains `summary?: string`, set on every deferred tool and on none of the core (a
  test checks). One line, at most 100 characters, saying what the tool does ("Lists a list's members and its
  pending invitations"): no rules, no handle syntax, property names in backticks (the house rule in
  `prompt/constants.ts`'s JSDoc).
- `WAITING` is unchanged: it holds real names.
- `index.ts`: `TOOLS = toolSpecs()` for the request, `PROMPT = promptVersion(SYSTEM_PROMPT, <every spec>,
  QUARANTINED_PROMPT)`.

### `find_tools` (a new folder under `tools/`, laid out like `tools/choose/`)

- Spec: `strict: false` (only database writes are strict, `adapters/types.ts`). Input `{ names: string[] }`, each
  item an `enum` of the 25 deferred names. The schema type has no `minItems`: the tool's `check` refuses an empty
  list.
- Description: what it does; that a tool it returns is called with `call_tool` from the next message on; that a
  loaded tool stays loaded for the conversation; then the catalogue, one `- name: summary` line per deferred tool
  in `TOOLS` order, **generated from the registry**, never hand-written.
- Run, for each name in order: not loaded → `{ name, description, inputSchema }` from the tool's spec, and the name
  joins the loaded set; already loaded, or named twice → `{ name, status: 'already_loaded' }`. Output
  `{ tools: [...] }`, `wrote: false`. No card, no database, no device action. Its `status` event is
  `{ tool: 'find_tools' }`.
- It reaches the turn's loaded set through `ToolContext`/`TurnTools` (`loop/types.ts`), as `handles` and
  `quarantinedModel` do.

### `call_tool` (a spec only)

- Spec: `strict: false`; input `{ name: string, input: <any object> }`, both required, no other property.
  Description: calls a tool that `find_tools` loaded; `name` is its name and `input` exactly what its input
  schema asks for; the result is that tool's result; a tool in your own tool list is called directly.
- `JsonSchema` (`tools/schema/types.ts`) can't express an open object today: every `object` has `properties`,
  `required` and `additionalProperties: false`. Add an open-object variant for `call_tool.input` alone. Both
  adapters pass `inputSchema` to the provider unchanged (`anthropicMessages` `input_schema`, `openaiMessages`
  `parameters`); check the open object reaches each as `{ "type": "object" }` and that neither provider refuses
  it with `strict: false`.
- No `run`: the loop unwraps it (below), and `validate()` and `Resolver` never see `call_tool`'s own schema.

### Unwrapping (`tools/index.ts`, called first thing per call in `Turn.runCalls`, `loop/Turn.ts`)

`unwrap(call, loadedBefore)` gives a `ToolCall` with the **same id** and the real name and input, or a refusal:

| The model's call | Result |
| --- | --- |
| `call_tool` whose input isn't `{ name: string, input: object }` | `invalid_input` |
| `call_tool` naming `call_tool` or `find_tools` | `invalid_input` |
| `call_tool` naming no tool | `unknown_tool` |
| `call_tool` naming a core tool | unwrapped; runs as a direct call would |
| `call_tool` naming a deferred tool not in `loadedBefore` | `not_loaded` (new code): "Load it with find_tools first, then call it in your next message." |
| `call_tool` naming a loaded deferred tool | unwrapped |
| a direct call naming a deferred tool | `unknown_tool`: "There is no tool named X in your tool list. Load it with find_tools, then call it with call_tool." |

- It runs before the `status` event, so `status` names the real tool (the app's `READS`, the eval's `calls`), and
  a refusal sets `invalid`. When no name can be read, `status` names `call_tool`.
- `loadedBefore` is the loaded set as `runCalls` found it. A `find_tools` earlier in the same message adds to the
  live set only.
- Everything after works on the unwrapped call, unchanged: `resolve`, `cardFor`, `PendingCall` (the real name and
  the model's inner input), `applyDecisions` (re-resolves by the real name; the loaded check isn't repeated on
  confirm), device `action` events, `look_up_first`. The result answers the `call_tool` call by its id, so the
  transcript stays one each adapter accepts.
- The direct-call refusal lives in `unwrap`, never in `resolve`: `applyDecisions` resolves a confirmed call by its
  real name.
- `refused()`'s error union gains `not_loaded`. All three refusals are `invalid: true`, so the eval's invalid-call
  rate counts them.

### The loaded set in the conversation (`protocol/types.ts`, `protocol/index.ts`, `loop/Turn.ts`)

- `Conversation.loaded: string[]`, names in load order, `[]` for a new conversation. It can't be read back from
  the transcript, which is each adapter's own format.
- The request's shape check refuses a `loaded` that isn't an array of deferred tool names (`invalid_request`). A
  device that edits it gains nothing: at worst the model calls a tool whose description it hasn't read, and
  `resolve()` still checks the input.
- `Turn` reads it, `find_tools` adds to it, `finish()` saves it, a paused turn's included.
- Every open conversation ends as `conversation_outdated` anyway: decision 8 changes the prompt version.

### The app (`src/state/ChatContext/constants.ts`)

`READS` gains `find_tools`; its JSDoc says why (it changes nothing). Without it the app shows a load as "making
changes". `call_tool` never reaches the app. An app built before this change shows a load as "making changes"
for that one call; accepted, since the chat runs only locally and on staging.

### Evals (`scripts/chat-eval/cases.json`)

- 75 of the 97 fake scripts call a deferred tool directly, and would now be refused. Rewrite them with a one-off
  script kept in the session's scratchpad, never committed. Per case, across its turns in order: before the first
  message that calls a deferred tool not loaded yet, insert a message
  `{ "calls": [{ "name": "find_tools", "input": { "names": [...] } }], "say": "…", "then": "…" }` naming every
  not-yet-loaded deferred tool that message calls; and wrap every deferred call as
  `{ "name": "call_tool", "input": { "name": …, "input": … } }`. Placeholders inside the nested `input` are filled
  already: `handlesFor` (`scripts/chat-eval/fixture.mjs`) recurses. Check that no setup step's `fake` field calls a
  model tool, and whether the sets in `scripts/chat-eval/archive/` hold fake scripts; rewrite those the same way if
  they do.
- `caseHash()` (`scripts/chat-eval/store.mjs`) leaves fake scripts out, so earlier runs still count.
- `expect.calls` counts calls by name (`grade.mjs`), and no case expects `find_tools`. Check that nothing in
  `grade.mjs` counts or caps every call in a way the loads would trip.
- Add one sentence on the loads to `cases.json`'s `about`.

### Tests

- `tools/index.test.ts`: `toolSpecs()` is the five core tools in order, then `find_tools`, then `call_tool`; every
  deferred tool has a summary of at most 100 characters and no core tool has one; the catalogue lists every
  deferred tool once, in order; changing a deferred tool's description changes `promptVersion()`; each row of the
  unwrapping table.
- `find_tools`: returns definitions, answers `already_loaded`, adds to the set, refuses an empty list.
- `loop/index.test.ts`, through `call_tool`: `status` names the real tool; a write runs; a call waits on a card and
  runs once the resumed turn confirms it; a device tool's `action` names the real tool; `not_loaded` for a tool
  never loaded and for one loaded in the same message; a direct call of a deferred tool is refused; `loaded` is
  saved in `done`'s conversation, a paused one's too, and read back on the next request.
- `protocol/index.test.ts`: the `loaded` shape check.
- The app test that covers `READS`, if one does.

### Out of scope

Moving prompt rules into loaded text (decision 4); unloading; query search; Anthropic's `defer_loading` and
`tool_reference`; changing the core list or the call cap without the owner's word; logging tool names on the
server.

## Verification

1. `npm test`, `npm run typecheck`, `npm run rules:check` (one class per file in the chat function, helpers in a
   component's `utils.ts`).
2. The free fake run of the whole set on the local stack (`CHAT_PROVIDER=fake`; `scripts/chat-eval.mjs`'s JSDoc):
   every functional case passes, and hostile and gender cases grade as they did before.
3. The new prompt version, recorded in the log.
4. Nothing paid in this step.

## Before starting

Run `/librarian ask` on the chat's prompt cache, its tool specs and `promptVersion()`: an entry may constrain the
tool order or the strict tools, and the index names none.

## After

Write the implementation log. Hand `kb-writer` what a reader of the code would miss: why one `call_tool` on every
provider (the rejected options and their cache and thinking cost); why the loaded set lives in the conversation;
the same-message rule and its reason; that the core came from eval counts, with no real usage data behind it.
