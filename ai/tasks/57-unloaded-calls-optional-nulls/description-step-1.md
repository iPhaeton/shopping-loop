# Task 57, step 1: a deferred tool runs before it is loaded, and a field that takes null may be left out

Requested by the owner on 2026-12-12, in conversation, on branch `feat/ai-chat-voice` after commit `fc2451c`. The two
changes are the owner's; "agent's detail" marks what the owner has not seen and may overrule at review. Paths are from
`supabase/functions/chat/` unless they start with another top folder.

## Terms

- **Deferred tool:** one of the 25 tools not sent in `tools` (task 53,
  [chat-tools-are-deferred-behind-find-tools-and-call-tool](../../kb/entries/chat-tools-are-deferred-behind-find-tools-and-call-tool.md)).
  The model loads its definition with `find_tools` and calls it through `call_tool`.
- **Early call:** a `call_tool` naming a deferred tool that is not in the loaded set as its message found it
  (`loadedBefore`, `Turn.runCalls` in `loop/Turn.ts`). Today `unwrap` (`tools/index.ts`) refuses it as `not_loaded`.
- **Nullable field:** an input property whose schema is `anyOf [ …, { type: 'null' } ]` (`nullable`, `orNull`, `AFTER`).
  Today every one is in `required`.

## Why

Measured from the stored runs' `calls` and their `outcome` (scratch scripts, not kept).

- **Early calls are common, and most are right.** Baseline `baseline-after-eval-updates` (2026-12-10, prompt
  `3563d5af59a1d9fd`, runs `-122322`, `-130458`, `-133304`, 1,820 runs): 191 of the 1,226 runs that loaded a tool made
  one early call, never more. 184 came in the same message as the `find_tools` that loaded the tool; 7, all `read_notes`,
  had no `find_tools` first. 113 of the 191 inputs passed `validate` against the tool's schema, and each was sent again
  unchanged in a later message and was accepted (112 ran; the stored transcript holds no result for the other): each
  refusal cost a model call and nothing else. On
  2026-12-11, after task 56 (prompts `a3fa96665b479e6b` to `0b1e27da567fc59a`, 650 runs that loaded a tool): 131 early
  calls, 71 valid against today's schemas. Most were `set_items_deleted` and `set_items_done`; the commonest wrong guess was
  an extra `listId`.
- **The refusal guards nothing.** The loaded set is no safety boundary: `resolve` checks every input, and `cardFor` puts
  the same cards on a call whether its tool was loaded or not (the KB entry above: "a device that edits the set gains
  nothing").
- **Left-out nullable fields.** Of the 78 wrong early inputs in the baseline, 13 were wrong only because they left out
  required fields whose right value was null: `find_items_by_note` 10 (`after`; `listId` too in 5), `list_notifications`
  3 (`query` and `after`). In 10 more `list_notifications` calls `{}` was sent and the later call searched "Garden", where
  null would also have been valid. It is not only early calls: once task 56 removed `exact`, Haiku left `after` out of 28
  of 155 `list_lists` calls, which is why `fromFirstPage` (`tools/index.ts`) now reads a missing `after` as null.

## Owner's decisions (2026-12-12)

1. **A `call_tool` naming a deferred tool runs whether or not the tool is loaded:** in the same message as its
   `find_tools`, or with none at all. The model is still told to load a tool before calling it.
2. **A nullable field may be left out, and leaving it out is the same as sending null.** The schemas say so too: the field
   leaves `required`.

## Agent's decisions (the owner may overrule them at review)

1. **An early call does not load its tool.** `loaded` gains a name only from `find_tools`, so it keeps meaning "definitions
   the model has read", and `find_tools`' repeat refusal stays right.
2. **A refused early call says the definition was not read.** When `resolve` or a tool's `check` refuses an early call
   (`invalid_input`), its message gains: "`<name>` was not loaded when you called it, so you wrote this input without
   its schema: read the schema in the find_tools result that loads it before you call it again." Other refusals
   (`look_up_first`, `duplicate_call`) are unchanged. (Reworded in the plan, 2026-12-12, from "load it with find_tools
   to read it": 184 of the 191 early calls came in the same message as their load, whose result already holds the
   schema, and a second load is refused as `already_loaded`.)
3. **A direct call of a deferred tool by its own name stays `unknown_tool`.** Only `call_tool` was asked for, and the
   baseline has no direct call.
4. **`set_item_note`'s `notes[].note` stays required.** There null removes the note, so a forgotten field would delete it,
   at once on an unmarked item. Every other nullable field reads, narrows a search, sorts or opens a screen.
5. **`callKey` (`loop/Turn.ts`) compares inputs after the nulls are filled in**, so `{ query: "x" }` and
   `{ query: "x", after: null }` in one message are the same call.
6. **`call_tool`'s description stays** "Calls a tool that find_tools loaded": it still tells the model the way to do it.

## What

### 1. Early calls run

- **`unwrap`** (`tools/index.ts`): drop the `not_loaded` branch. A `call_tool` naming a deferred tool unwraps to that call
  whether or not it is in `loaded`. Remove `not_loaded` from `refused`'s codes and from the table in `unwrap`'s comment.
  `loaded` stays an argument for `find_tools`' repeat check.
- **`Turn.runCalls`** (`loop/Turn.ts`): `loadedBefore` stays, for that check and for decision 2. Rewrite its comment ("A
  tool loaded by this message counts only from the next one").
- **`FIND_INTRO`** (`tools/deferred/constants.ts`): replace "Wait for this result before you call a tool it loads: a
  call_tool in the same message as the find_tools that loads its tool is refused." with "Load a tool before you call it,
  and wait for this result: its definition says what the tool's input needs and what its result holds." Keep the
  never-changes sentence. Add to the comment above it the 2026-12-12 decision and the baseline's counts.

### 2. Nullable fields may be left out

- **The schemas.** Each of these leaves its object's `required`:

  | tool | fields |
  |---|---|
  | `list_lists`, `list_items` (sent) | `query`, `after` |
  | `find_items_by_note` | `listId`, `after` |
  | `list_members` | `query` |
  | `find_people` | `listId` |
  | `list_notifications`, `list_blocked_people` | `query`, `after` |
  | `set_sort` | `listId`, `todo`, `az` |
  | `open_screen` | `listId`, `showDeleted` |

  Where a description says what null does ("null reads them all", "null for off", "Must be null when `listId` is
  null"), it also says that leaving the field out does the same. A new nullable field is optional by default (agent's
  detail: how, such as a helper that builds `required`, is the implementer's choice).
- **The fill.** `fromFirstPage` in `resolve` (`tools/index.ts`) becomes a general fill, before `validate`: every absent
  property whose schema accepts null becomes null, in nested objects and in arrays of objects too. `set_item_note`'s
  `note`, still required, is refused as now. `resolve` runs again for a confirmed call (`Turn.applyDecisions`), so the
  fill covers that path too. Tools keep receiving every field.
- **Strict tools.** No tool sent in `tools` with `strict: true` may have an optional property: OpenAI-compatible strict
  mode wants every property required, and Anthropic allows at most 24 optional parameters across strict tools
  (`ToolSpec`, `adapters/types.ts`). Today the only sent strict tool, `add_items`, has no nullable field, and deferred
  tools never reach a provider as strict.

## Tests

- `tools/index.test.ts`: "refuses a call_tool naming a deferred tool not loaded yet as not_loaded" becomes "unwraps it".
  An early call with a wrong input gets the decision-2 sentence; a loaded one doesn't. Catalogue: every nullable field is
  optional except `set_item_note`'s `note`; no sent strict tool has an optional property. `resolve`: `find_items_by_note
  { query }`, `set_sort { date }` and `open_screen { screen }` are filled; `set_item_note` with no `note` is refused.
- `loop/index.test.ts`: "refuses a tool loaded in the same message, and one never loaded, as not_loaded" becomes "runs
  both"; a second load of a tool already called early is a real load, not `already_loaded`; two copies of one call, one
  with `after: null` and one without, are one `duplicate_call`.
- The tool tests beside each changed tool pass as they are, or change only where a test asserted a required field.

## Docs and KB

- `docs/chat-eval.md`, *Writing a case* (the fake-script paragraph): a same-message call is no longer refused. Fake
  scripts keep loading in a message of their own, and their explicit nulls stay valid, so no case changes.
- Through the `kb-writer`: `chat-tools-are-deferred-behind-find-tools-and-call-tool` ("A tool counts as loaded only from
  the message after its `find_tools`", and `not_loaded` in its table), `chat-searches-return-exact-matches-first`
  (`fromFirstPage`), `chat-deferred-tools-measured`, `chat-list-members-misrouted-to-core-search-tools` and
  `chat-eval-run-store` (each names `not_loaded`: a historical code from now on).
- `site/free`: nothing the user sees changes.

## Done when

- `npx jest supabase/functions/chat scripts/chat-eval`, `npm test`, `npm run typecheck`, `npm run rules:check` and
  `npm run kb:check` pass, and the fake run ends `SELF-TEST OK` (the main set and each archived set).
- The edge function boots, and the log gives the new prompt version (open conversations end with
  `conversation_outdated`, as for any tool change).
- `implementation-log-step-1.md` gives the prompt version and the command for the paid run below.

## Next: a paid run, only on the owner's go-ahead

The descriptions and schemas change, so by `docs/chat-eval.md` (*What makes a run due*) the hostile set is due, and the
functional set too, since both decisions change what a call does. The owner chooses. Agent's suggestion, 20 runs each,
the cases with the most early calls: `hard-app-notice-en` (15 of 20 in the baseline), `notes-clear-en` (13),
`device-theme-en` (12), `device-privacy-en` (11), `lists-bin-en` (11), `notes-find-all-en` (9), `dual-dairy-tick-en` (9,
and 21 of 60 on 2026-12-11), `items-bin-containing-hard-en` (21 of 40), `items-bin-containing-en` (20 of 60),
`items-dairy-tick-en` (17 of 60), `invitations-block-en` and `invitations-decline-en` (the `list_notifications {}` calls).

Read first:
- How many early calls now run, how many are refused and why, and whether the refusal sentence (decision 2) gets a load.
- Model calls a run, against the baseline: an early call that runs saves the model call its refusal cost.
- Whether a call made without the definition misreads its result, as issue 7 in `docs/chat-known-issues.md` did with
  `rename_item`'s `formerName`.
- Whether `set_sort` or `open_screen` with a field left out did what the user asked.
