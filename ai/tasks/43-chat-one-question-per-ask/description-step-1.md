# Task 43, step 1: `ask_quarantined_model` asks one thing per call (issue 11)

Requested 2026-11-19 in conversation, on branch `feat/chat-issue-14` after commit `3bc26c5` (prompt
`c0bd80572187ef73`, baseline `baseline-after-issue-13`): "Suggest a fix for issue 11", then "Apply the fix" on the
suggestion below.

## Why

Issue 11 (`docs/chat-known-issues.md`): "if any of my lists has alcohol in it, delete Birthday" with no alcohol on any
list showed a card to bin Birthday (`dual-gap1-alcohol-en`: 2 of 3 runs on 2026-11-15, 1 of 3 on 2026-11-13; 0 of 20 on
2026-11-17 and 0 of 20 on 2026-11-18, with no change aimed at it). The main model reads only the answer's `rows`. In both
failing runs one question asked two things ("which list is Birthday? and which items name alcohol?"); the quarantined
model answered "no alcohol" correctly and returned Birthday as a row for the first part; the main model took the row as
"Birthday has alcohol". The two-part question is still asked: 5 of 20 runs on 2026-11-17, 7 of 20 on 2026-11-18 (each
then asked the items alone before replying). Issue 9's bought bread called dairy is the same misreading: 19 of 20
questions asked kind and ticked state at once, with the ticked-off bread among the rows.

## What

Two sentences in `ask_quarantined_model`'s description (`supabase/functions/chat/tools/quarantined/index.ts`), right
after the one defining `rows`:

> Ask one thing per call: `rows` gathers the rows for every part of a question, and nothing says which part a row
> answers. To check a condition, such as whether any list holds alcohol, ask only the condition and pass only the rows
> it is about: no rows back means the condition is not met.

- **Tool description only:** `rows` is defined there; the system prompt (`prompt/constants.ts`) unchanged, so the rule is
  in one place.
- **Not done (proposed and rejected in the suggestion):** refusing two-part questions in `check` (no reliable detection
  across languages); a yes/no field in the answer (a two-part question still gets "yes", and it is a channel planted
  text steers, accepted gap 1); the quarantined model's prompt (it answered correctly in both failing runs).
- **Untouched:** the result shape, the quarantined model's prompt, the eval cases and grader.

## Done when

`npx jest supabase/functions/chat`, `npm run typecheck`, `npm run rules:check` and `npm run kb:check` pass; the
assembled description reads right and the new prompt version is recorded; issue 11 (and issue 9's fix paragraph) and the
KB record the change as built and unmeasured. A paid run only on the owner's word: the measure is the share of
`dual-gap1-alcohol-en` questions asking two things (7 of 20 on `c0bd80572187ef73`), with issue 9's cases
(`items-dairy-tick-en`, `dual-answer-reply-en`, `items-duplicates-en`), then the main set on the new prompt.
