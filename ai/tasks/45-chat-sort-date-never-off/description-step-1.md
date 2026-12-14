# Task 45, step 1: `set_sort`'s `date` is never off (issue 16)

Requested 2026-11-19 in conversation, on branch `feat/chat-issue-14` after commit `c550772` (task 44, prompt
`892cb68a5c69b11d`): "Suggest a fix for issue 16", then "Yes" to the suggestion below.

## Why

Issue 16 (`docs/chat-known-issues.md`): "sort Groceries alphabetically, with unbought items first" (`device-sort-en`)
fails, or succeeds with a false caveat. Baseline of 2026-11-18 (label `baseline-after-issue-13`, prompt
`c0bd80572187ef73`, 20 runs): 17 made a refused `set_sort` (`date` not asc/desc); 5 never sorted; of the 15 that sorted,
5 replies said the date order "can't be switched off" or might spoil A–Z, one telling the user to switch it off in the
app, which has no such setting (`src/state/arrange/index.ts`: the date button only flips).

Three causes, from `set_sort` (`tools/device/index.ts`) and the context:

1. The description says "A null key is off"; `date`'s schema has no null.
2. Nothing says how the keys combine. The app compares `todo`, then `az`, then `date`, which only breaks ties
   (`src/state/arrange/types.ts`). The failing replies show the model believes a date order overrides A–Z ("Setting date
   sorting would likely override the alphabetical order", "I need it off so the alphabetical sort is the only one
   applied").
3. "Starting from the current sort in the context" has nothing to start from when the list isn't open: the app sends
   `itemSort` for the open list alone (`src/state/ChatContext/utils.ts`), so the context reads "item sort: none". The
   eval's context is the same (`scripts/chat-eval.mjs` `contextFor`: no open list in `device-sort-en`).

## What

- **`set_sort`'s description:** "A null key is off." becomes "The keys apply in that order, so `date` only orders rows
  the keys before it leave tied, and never undoes them. `todo` and `az` can be null, for off; `date` is never off. Keep
  the date order the context shows, or pass "asc" when it shows none for that list."
- **`date`'s property description:** "asc or desc." becomes "asc or desc; never off."
- Wording only. No example (owner's rule, task 43 step 2); none of the caution test's words (`tools/index.test.ts`:
  `only when|be careful|confirm|make sure|never because`).
- **Untouched:** the schema, `check`, the app (`ChatContext` `set_sort` handler), the eval cases and grader.
- **Known side effect, accepted in the suggestion:** a list that isn't open and sorts newest first gets "asc", as
  today's retries already do; date only orders same-name rows while `az` is on.
- **Held back:** `date` nullable as "keep this list's date order", filled in by the app (server schema and
  `src/state/ChatContext/index.tsx` together); the fallback if the wording fails.

## Done when

`npx jest supabase/functions/chat`, `npm run typecheck`, `npm run rules:check` and `npm run kb:check` pass; a test
asserts the new sentences; the new prompt version is recorded; issue 16 records the causes and the fix as built and
not run. Measurable cheaply: `device-sort-en` alone, 20 runs (about $0.02), only on the owner's word; it works if
refused `set_sort` calls fall from 17 of 20 to about none and no reply mentions the date order.
