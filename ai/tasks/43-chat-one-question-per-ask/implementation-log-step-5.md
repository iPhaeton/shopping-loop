# Task 43, step 5: implementation log

Written 2026-12-07. Branch `feat/ai-chat-voice`, on top of `966109a` with step 4 uncommitted; not committed at the
time of writing. Prompt `f2144b981b67a00d` → `d027f5d1d103502e`, computed through `jiti` as in step 3's log.

## What changed

- `supabase/functions/chat/tools/quarantined/constants.ts`:
  - `QUARANTINED_PROMPT` has the sentence from the description.
  - Its JSDoc has a paragraph with the step 4 figures, and why there is no example.
- `tools/quarantined/index.test.ts`: the `parts` description test asserts the sentence.

## Decisions

- **"entry", not "part".** The sentence sits among the prompt's own words ("one entry for each thing"), and "part" is
  the name of a field inside an entry.
- **Placed after "a question about one thing has one entry."** Both sentences say how to count entries.

## Verification

- `npm test`: 97 suites, 2,757 tests passed.
- `npm run rules:check`: 0 to fix.
- No fake run: `adapters/fake/index.ts` never reads the system prompt.
- No paid run yet. The owner's stack runs Anthropic, and its runtime started before this edit. The runner refuses until
  `docker restart supabase_edge_runtime_shopping-list`, which keeps the keys.

## KB

No change. The reason sits in the prompt's own comment.
[chat-quarantined-model-reads-typed-text-the-main-model-never-sees](../../kb/entries/chat-quarantined-model-reads-typed-text-the-main-model-never-sees.md)
still holds: it describes one entry per thing asked about and names no prompt version newer than step 4's measured
one.
