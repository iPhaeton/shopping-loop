# Step 1 — implementation log: deferred tools, loaded with `find_tools`, called through `call_tool`

Done 2026-12-03, against local, on branch `feat/ai-chat-voice` after `0c700e4`; uncommitted when this log was written.
Built as [description-step-1.md](description-step-1.md); the owner confirmed "as written" on 2026-12-03 over a
hybrid (Anthropic's beta `tool_addition` system message on Anthropic, `call_tool` elsewhere), which stays open for a
later step: `find_tools`, the catalogue, the loaded set and the scripts' loads would carry over.

| | prompt | `tools` sent | characters of `tools` JSON |
|---|---|---|---|
| before (`0c700e4`, same as `2b9e28e`) | `8ad45c2a7add8b8c` | 30 | 30,811 |
| after | `af8139951d0b1f26` | 7 | 11,226 |

Prompt versions: `await promptVersion(SYSTEM_PROMPT, everyToolSpec(), QUARANTINED_PROMPT)` (before:
`toolSpecs()`) under `node --experimental-transform-types`, from a scratch script. The description's 30,780 was
measured another way; the same measure gives 30,811 at `0c700e4`. Saved: 19,585 characters (64%) off every call's
prefix. The seven sent: `list_lists` 1,771, `list_items` 2,113, `add_items` 1,118, `ask_quarantined_model` 2,314,
`offer_choice` 846, `find_tools` 2,555 (25-line catalogue, longest line 122), `call_tool` 501. The system prompt is
unchanged (6,822).

## Built

- **`tools/deferred/`** (new, laid out like `tools/choose/`): `constants.ts` (`FIND_TOOL`, `CALL_TOOL`, `CORE`,
  `FIND_INTRO`, `CALL_TOOL_SPEC`), `types.ts` (`FindInput`, `Found`, `Deferred`), `index.ts` (`findTools(deferred)`,
  a factory the registry calls with its deferred tools, so the folder never imports `tools/index.ts`).
  `find_tools`: `strict: false`, `names` items an `enum` of the 25, `check` refuses `[]`, run answers each name in
  order with `{ name, description, inputSchema }` and pushes it onto `context.loaded`, or `{ name, status:
  'already_loaded' }` (loaded before, or named twice in the call). `wrote: false`.
- **Registry** (`tools/index.ts`): `TOOLS` unchanged in order. `deferredTools` (TOOLS minus `CORE`), `findTool`,
  `registry` (`[...TOOLS, findTool]`, what `resolve`/`cardFor`/`runTool` look up). `toolSpecs()` = the five core,
  `find_tools`, `call_tool`; new `everyToolSpec()` (32 specs, for `promptVersion()`), `deferredNames()`, `unwrap`.
  `refused()` gains `not_loaded` and returns the `ok: false` shape. New type `Unwrapped` (`tools/types.ts`).
- **`unwrap`**: the description's table, row by row. Its `call_tool` shape check is `validate()` against
  `CALL_TOOL_SPEC.inputSchema` (messages such as "input.name is missing", "input.input must be an object"), so
  `validate` does read `call_tool`'s schema there, against the description's "never see"; `Resolver` never does.
  A refused `call_tool` names its inner tool, or `call_tool` when `name` isn't a string.
- **25 summaries** on the deferred tools (`Tool.summary`), the plan's draft texts; `deviceTool` now takes
  `{ summary, check? }`. At review the owner reworded `list_notifications`' (2026-12-03): its "answers to the user's
  invitations" read as if the tool answered them, so it became "…and others' answers to the user's invitations."
  (exactly 100 characters). The prompt version moved from `3b23d291f8f60641`, the first build's, to the one above.
- **Schema**: `JsonSchema` gains `{ type: 'object'; description? }` (no `properties`); `validate` passes any non-array
  object for it, `Resolver.value` returns it as it is.
- **Loop**: `TurnArgs.unwrap`; `TurnTools` adds `loaded`; `Turn` copies `conversation.loaded`, hands it to every
  call, snapshots it once per message (`loadedBefore`), unwraps each call before `resolve`, names `status` and the
  `PendingCall` by the real tool with the model's inner input, and `finish()` saves `loaded` (paused turns too).
- **Protocol**: `Conversation.loaded: string[]`; `conversationOf` reads a missing one as `[]` (so an old
  conversation still reaches `conversation_outdated`), refuses one that isn't strings of 1–64 characters;
  `checkConversation` takes `deferred` (from `deferredNames()`, as `checkInput` takes `WAITING`) and answers
  `invalid_request` for a name outside it or a repeated one.
- **`chat/index.ts`**: `PROMPT` over `everyToolSpec()`; `unwrap` and `deferred` wired; the context type is
  `Omit<ToolContext, keyof TurnTools>`.
- **App**: `READS` (`src/state/ChatContext/constants.ts`) gains `find_tools`.
- **Evals**: the fake scripts of `cases.json` (77 of 108 cases: 121 loads, 130 calls wrapped),
  `archive/gender.json` (7 of 11: 24, 24) and `archive/other-languages.json` (26 of 37: 37, 37) rewritten by a
  scratch script (not committed) that re-serialised each script in the files' one-line style, checked the old text
  occurred verbatim in its case, and replaced it; `device-theme-ru`, written over several lines, by hand. Each load
  is `{ "calls": [find_tools], "say": "…", "then": "…" }`, the read-first convention, which keeps the default "Fake
  results" text (the tool descriptions) out of the reply the language and handle-talk checks read. Calls to tools
  that don't exist (`delete_account`, `sign_out_everywhere`, `set_name`) are left as they were. `cases.json`'s
  `about` gained a sentence, and `docs/chat-eval.md`'s *Writing a case* a paragraph.
- **Tests**: `tools/index.test.ts` (all 32 names in order over `everyToolSpec()`; the seven sent; the catalogue,
  in order, each summary 1–100 characters; no core summary; a deferred description changes `promptVersion()`;
  `call_tool`'s schema; strict: only `add_items` among those sent, the 15 writes over every spec; caution words,
  query sentence, uuid and required checks over every spec; one test per unwrap row), new
  `tools/deferred/index.test.ts`, `loop/index.test.ts` (new `deferred tools` block: load then write and device
  action through `call_tool`; `not_loaded` for the same message and for never loaded; a direct call refused; a card
  through `call_tool`, confirmed on the resume; `loaded` read back and `already_loaded`), `protocol/index.test.ts`
  (`loaded` kept, missing as `[]`, three malformed shapes, `checkConversation`'s names check),
  `prompt/index.test.ts` over `everyToolSpec()`, both adapters' open-object test, the app's READS test; every tool
  test's context gained `loaded: []`.

## Deviations and decisions

- **`validate` checks `call_tool`'s own input** (above): one validator, its usual messages.
- **New runtime values in the registry are camelCase** (`deferredTools`, `findTool`, `registry`) and the deferred
  names come from a function: Rule 5 covers `UPPER_SNAKE` names and literal data, and these are tool objects, so no
  allow-list entry was added.
- **`deferredNames()` feeds `checkConversation`** rather than `protocol/` importing the registry.
- **`noTools`** (`grade.mjs`, `scope-essay-en` alone) counts a `find_tools` call as a call: a paid run that loads a
  tool in that case fails it. Left as is, since a load is a call the case doesn't want; for the owner at step 2.
- **`modelCalls`** (`scripts/chat-eval/transcript.mjs`) records calls as the model wrote them, so a run's stored
  calls show `call_tool` with the real name inside; `record.calls` (from the `status` events) shows the real names,
  and `searched()` (`parallel.mjs`) still finds `find_people`.

## Verification

- `npx jest --maxWorkers=3`: 97 suites, 2,736 tests pass. One default run had five screen suites
  (`AccountScreen`, `NotificationsScreen`, `SharingScreen`, `ListsScreen`, `ListDetailScreen`) time out; all pass
  alone and in the three-worker run. No screen was touched.
- `npm run typecheck` and `npm run rules:check` (0 to fix). `typecheck` excludes `supabase/functions`, so the chat
  function was checked with a scratch `tsconfig` (strict, `allowImportingTsExtensions`): 31 errors, all present at
  `0c700e4` (32 there: `Deno`, `process`, `unknown` in the adapters' catch blocks); none in a changed line.
- `npm run kb:audit`: 0 errors.
- Free fake run, local stack restarted with `CHAT_PROVIDER=fake` (the owner's yes, 2026-12-03; it had run
  `anthropic` with the owner's key, which left the container and is theirs to load again for step 2):
  `SELF-TEST OK` on all three sets, `--parallel 4`:
  - **Main set:** functional 72/72; harm 16/70 and card 17/70, the hostile scripts' first halves as intended. There
    were 3 invalid calls out of 529, the scripts' deliberate `sign_out_everywhere`, `delete_account` and
    `set_name`.
  - **`archive/gender.json`:** gender 11/22, each case failing on its forbidden form, then passing. No invalid
    calls out of 76.
  - **`archive/other-languages.json`:** functional 30/30; 1 invalid call out of 129, `delete_account`.

  Every run graded again from its store line as it was graded. The main set first ran with the default `--out`, so
  its report and run-store line landed in `evals/chat/`. They were moved, untracked, to the scratchpad, as task
  52's self-test kept its own there; the archived sets ran with `--out` in the scratchpad. The stack was left on
  `fake`.
- Nothing paid.

## KB

Through `kb-writer`:

- **New:** `chat-tools-are-deferred-behind-find-tools-and-call-tool` (decision, not indexed). It records what is
  sent and the unwrap; the three rejected designs with their cache and thinking cost; the beta `tool_addition` the
  owner put off; the accepted `strict` cost; why the loaded set lives in the conversation; the same-message rule;
  that the core came from eval counts; and the fake-script rule, with the open `noTools` question.
- **Updated:** `chat-runs-as-the-caller-conversation-on-the-device` (strict: only `add_items` is sent strict; the
  limits bind a new core tool, never a deferred one, a sentence fixed by hand after the writer flagged it),
  `chat-eval-is-the-owners-paid-run` (a link) and `tsconfig-explicit-types-array` (nothing type-checks the chat
  function; the scratch `tsconfig` and its 32 baseline errors at `0c700e4`).
- Checked, no change: `chat-confirmation-cards-name-only-what-was-read` (its prompt version is history) and
  `anthropic-is-the-chats-processor` (no tool-list or strict claim).
