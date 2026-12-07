# Step 3 — stop the model loading a tool it already loaded

The owner's call of 2026-12-07, in conversation, on `ai/suggestions/eval-updates.md` issue 1 ("unnecessary find_tools"
in `dictated-name-and-mark-en`, `people-invite-en`, `people-invite-cancel-en`, `people-add-and-invite-en`). Both
parts below were proposed by the agent with their texts and approved as drafted.

## What happens

The model loads every deferred tool a request needs in one `find_tools`, then calls `find_tools` again for each one,
one name at a time, before using it. The answer, `{ name, status: 'already_loaded' }`, is a success and does not stop
it.

Baseline, label `before-find-tool-fix`: `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-07-091729.jsonl`.

- Code `34ce34b8b8b13f60`, prompt `ae1454c080909757`.
- The four cases above plus `people-ambiguous-en`, 20 runs each; spent $0.097.

The repeats:

- 81 of 100 runs loaded a tool again, 174 times in all, read from the stored `calls` (`modelCalls`).
- Every repeat named exactly one tool, already loaded.
- `dictated-name-and-mark-en`: 20/20 runs, 84 repeats.
- 30 runs asked for the same tool again after an `already_loaded` answer, up to 5 times.
- 94 of the 174 repeats were followed by a call of that tool; 80 by another call.
- The 2026-12-03 20-run pass (`-200335`) had the same shape: 163 repeats, all single-name.

What they cost:

- Runs with a repeat made 0.4–0.9 more model calls than runs without; no `turn_limit`.
- The 8 failures (6 `offer_choice` between the Celinas, 2 "eggs eggs") are unrelated.
- The same code passed 81/100 of these cases on 2026-12-03 and 92/100 on 2026-12-07.

The core-tool refusal is weaker than step 2 recorded:

- Step 2 said each `find_tools` naming a core tool ended its loop at the refusal.
- On 2026-12-07 one `dictated-name-and-mark-en` run asked for `list_items` four times in a row. The store flattens a
  turn's calls, so whether they shared one message is unknown.
- It then called `list_items` directly, but went on repeating other loads (`list_members` ×3, `find_people`,
  `invite`). A refusal naming one tool does not teach the general rule.

## The change

1. **`FIND_INTRO`** (`supabase/functions/chat/tools/deferred/constants.ts`).
   - "Call it in your next message; it stays loaded for the rest of the conversation." reads as if a load lasts one
     message. It becomes:

     > A tool's definition never changes: once loaded, it stays valid for the whole conversation, so call it with
     > call_tool whenever you need it and never load it again.

   - It holds none of the caution words `tools/index.test.ts` bans.
2. **`unwrap`** (`supabase/functions/chat/tools/index.ts`) refuses a `find_tools` whose `names` is non-empty and
   names only tools in `loaded`, the set as the message found it.
   - The refusal runs after the refusal for a tool in `tools`, before the schema check.
   - It answers `invalid_input`, the same code as the other `find_tools` refusal, with no new code. It names every
     name the call gave, each once, and states the rule. For one name:

     > X is already loaded: its definition is in an earlier find_tools result. Every tool you loaded stays loaded
     > for the whole conversation, so call it with call_tool now and never load a tool twice.

     For several, the names are joined with `, ` and the sentence is plural: "X, Y are already loaded: their
     definitions are in earlier find_tools results. … so call them with call_tool now …". The agent's draft named
     only the first; the owner caught it at review, since the check requires all of them loaded.

   - A call that also names a tool not loaded, or an unknown one, runs: `load()` answers `already_loaded` for the
     loaded names, as before.
   - An empty list passes, for `find_tools`' own check.

Unchanged: the `already_loaded` answer, the `not_loaded` message, `CORE`, the eval cases.

## Verification

- Tests:
  - `unwrap`: the refusal for one, a repeated and two loaded names; a mix, an unknown name and an empty list passing.
  - The loop: a second request's repeat load is refused with `isError: true`, its status is `invalid`, the call
    beside it runs, and `loaded` is unchanged.
- `npm test`, `npm run typecheck`, `npm run rules:check`.
- The new prompt version.
- No fake script may load only loaded tools.
- Paid, on the owner's go-ahead: the same five cases at `--repeat 20 --parallel 4`, label `find-tool-fix`, against
  the baseline.
  - Read first: repeated loads, `find_tools` calls per run, model calls per run, refusals.
  - Pass rates go through `scripts/chat-eval-compare.mjs`, a weak signal here.
