# Task 43, step 2: implementation log

Written 2026-11-19. Branch `feat/chat-issue-14`, on top of `53b4523`, with step 1; not committed at the time of writing.
Prompt `c93e2a962510db01` (step 1, never run) → `9a0bb9a4a6690954`.

## What changed

- `supabase/functions/chat/tools/quarantined/index.ts`, `askQuarantinedModel.spec.description`: "such as whether any
  list holds alcohol" → "such as whether any list holds meat". The JSDoc bullet quoting the failing alcohol question is
  kept (history; not in `promptVersion()`).
- `docs/chat-known-issues.md`, issue 11's fix paragraph: the prompt version, the quoted sentence, and a sentence on why
  the example is meat.
- KB, written directly (a small fix):
  [chat-quarantined-model-reads-typed-text-the-main-model-never-sees](../../kb/entries/chat-quarantined-model-reads-typed-text-the-main-model-never-sees.md):
  the example quoted, the owner's rule that the example names no eval case's topic and why, the prompt version, and
  that `c93e2a962510db01` was never run.

## Decisions

- **"meat":** a condition on list contents like step 1's, and in no case of `scripts/chat-eval/cases.json` (the only
  tracked case file) nor in the fixture, checked by a whole-word grep. Other words checked and also absent: frozen,
  gluten, vegan, pet, baby, fish, spicy, sweet.
- **A new step, not an edit of step 1's log:** implementation logs are never edited.

## Problems

None.

## Verification

- Through `toolSpecs()` (temporary jest file, deleted): the sentence reads "…such as whether any list holds meat, ask
  only the condition…"; no tool spec mentions alcohol; `grep -i alcohol` finds nothing in `prompt/constants.ts` or
  `tools/quarantined/constants.ts`. Prompt version `9a0bb9a4a6690954`.
- `npx jest supabase/functions/chat`: 22 suites, 611 tests pass. `npm run typecheck` clean. `npm run rules:check`: 0
  to fix, 147 baseline entries. `npm run kb:check`: 0 errors, 2 warnings on other entries' line budgets.
- `docker restart supabase_edge_runtime_shopping-list`: up in 8 s, `CHAT_PROVIDER=anthropic` kept.

## KB

See *What changed*: one entry, written directly.

## Not done

As step 1: the paid runs, on the owner's go-ahead, now on `9a0bb9a4a6690954`.
