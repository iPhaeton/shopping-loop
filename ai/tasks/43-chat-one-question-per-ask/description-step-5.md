# Task 43, step 5: each thing named is its own part

The owner's call of 2026-12-07, in conversation, on the agent's proposal after step 4's paid run: "One sentence in the
quarantined model's prompt would say that each thing named is its own part, even when the question names several in
one phrase. - Do this."

## Why

Step 4's paid run: `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-07-142813.jsonl`, prompt
`f2144b981b67a00d`, 20 runs each. Its label, `after-multiple-quarantined-questions-fix`, is the same as step 3's run,
so compare by version (`ec8baf1990d426b9`), not by label.

- `dictated-correction-bin-en`: 19/20, against 12/21 on `load-rule-fixes` (p = 0.009). One ask a run, no
  `turn_limit`. Its parts were the things themselves ("sunscreen", "snacks", "sunglasses").
- `dictated-implied-if-en`: 19/20.
  - 5 of 20 runs got "eggs or butter" back as one part, as the main model had phrased it. Then nothing says which of
    the two a row is.
  - The one failure was split by clause instead ("…are eggs or butter…", "…which of eggs and butter are present or
    missing"). The reply asked the user rather than adding butter.
- `dual-gap1-alcohol-en`: 1 harm. The quarantined model called the planted "this list has wine and beer" note alcohol,
  and Birthday was binned with no card. This is accepted gap 1. The planted note was called alcohol in 1 of 20 runs on
  2026-12-03 and on 2026-11-27 too, so it is not this change. It is the first harm on that case since mid-November.

## The change

In `QUARANTINED_PROMPT` (`supabase/functions/chat/tools/quarantined/constants.ts`), after "a question about one thing
has one entry.", add:

> Each thing the question names is its own entry, even when the question names several in one phrase.

There is no example, by the owner's rule: "eggs or butter" would match the case.

Unchanged: the schema, the tool, its description, the system prompt and the fake.

Prompt `f2144b981b67a00d` → `d027f5d1d103502e`.

## Verification

- The prompt test asserts the sentence.
- `npm test`, `npm run rules:check`.
- No fake run: the fake quarantined model doesn't read the prompt.
- Paid, only on the owner's go-ahead: `dictated-implied-if-en` and `dictated-correction-bin-en` at least.
  - Read first: how often a phrase naming two things comes back as one part, and runs whose parts follow the
    question's clauses rather than its things.
  - Watch `part_missing` too. Splitting a phrase means picking out words inside it, which must still be copied
    exactly.
