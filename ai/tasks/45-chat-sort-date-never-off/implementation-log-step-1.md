# Task 45, step 1: implementation log

Written 2026-11-19. Branch `feat/chat-issue-14`, on top of `8295de3` (task 44); not committed at the time of writing.
Prompt `892cb68a5c69b11d` → `23450b0411b49a23`.

## What changed

- `supabase/functions/chat/tools/device/index.ts`, `setSort.spec.description`: "A null key is off." replaced by "The
  keys apply in that order, so `date` only orders rows the keys before it leave tied, and never undoes them. `todo` and
  `az` can be null, for off; `date` is never off. Keep the date order the context shows, or pass "asc" when it shows
  none for that list." `date`'s property description: "asc or desc; never off." A JSDoc on `setSort` gives the history
  (not in `promptVersion()`). Schema, `check` and the app untouched.
- `tools/device/index.test.ts`: new `describe('set_sort')`: the description holds the three sentences and not the old
  one, `date`'s schema is unchanged but for its description; `date` null and the text "null" are still refused and
  send nothing.
- `docs/chat-known-issues.md`: intro (16 among the built fixes, not run); issue 16's *What the user sees* (the false
  date caveat after a sort that worked), *How often* (5 of the 15 that sorted), *Why* (three causes);
  *Possible fix* replaced by *Fix built on 2026-11-19* and *How to measure it*.

## Decisions

- **Wording only,** as suggested and approved ("Yes", 2026-11-19). The nullable-`date` alternative (null keeps the
  list's date order, filled in by the app) is held back as the fallback: it changes the server and
  `src/state/ChatContext/index.tsx` together, and leaves the model's belief that a date order undoes A–Z.
- **"asc" when the context shows none,** not "ask the user": the user didn't mention dates, and "asc" is the default
  (`src/state/arrange/constants.ts`). Side effect accepted in the suggestion: a list that isn't open and sorts newest
  first is reset to oldest first, which the retries already did.
- No example; none of the caution test's words (`tools/index.test.ts:141`), so neither caution test changed.

## Problems

None. The stored run records keep call names, not inputs (`"set_sort (invalid)"`), so whether the model sent JSON
null or the text "null" can't be read back from them; the new test refuses both.

## Verification

- Evidence from the baseline of 2026-11-18 (`eval-anthropic-claude-haiku-5-5-low-2026-11-18-221753.jsonl`, 20 runs of
  `device-sort-en`): 17 with `set_sort (invalid)`, 5 graded fail, 5 of the 15 passing replies with a date caveat; one
  failing reply: "Setting date sorting would likely override the alphabetical order". Earlier labels: 15 of 20
  invalid in `baseline-after-issue-7` and in `tool-answers`.
- Through `toolSpecs()` (temporary jest file, deleted): the description and `date` read as above; prompt version
  `23450b0411b49a23`.
- `npx jest supabase/functions/chat`: 22 suites, 614 tests pass. `npm run typecheck` clean. `npm run rules:check`: 0
  to fix, 147 baseline entries.
- `docker restart supabase_edge_runtime_shopping-list`: running, started 2026-11-19T13:26:54Z, `CHAT_PROVIDER=anthropic`
  kept.

## KB

No entry written or changed. The facts a reader of `set_sort` needs (why `date` is never off, why "asc" when the
context shows none) are in its JSDoc; the measurements are in issue 16. `npm run kb:check`: 0 errors, 2 warnings on
other entries' line budgets (`coding-rules.md`, `edge-functions-local-dev-loop.md`).

## Not done

- No paid run (the owner's go-ahead per launch). Measurable on its own case: `device-sort-en` alone, 20 runs, about
  $0.02; works if `set_sort (invalid)` falls from 17 of 20 to about none and no reply mentions the date order.
- Issue 16 stays among the open issues until the owner marks it.
