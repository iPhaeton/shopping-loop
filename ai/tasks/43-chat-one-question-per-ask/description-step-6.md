# Task 43, step 6: step 5's sentence reverted

The owner's call of 2026-12-07, in conversation, after reading step 5's paid run: "Yes, revert. No option 2."

## Why

Step 5 added one sentence to `QUARANTINED_PROMPT`:

> Each thing the question names is its own entry, even when the question names several in one phrase.

That made prompt `d027f5d1d103502e`. It was measured with label `after-multiple-quarantined-questions-fix-1`:
`evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-07-153002.jsonl`, 20 runs each. The comparison against
step 4 is `evals/chat/compare-ec8baf1990d426b9-vs-403b3cb0ea800292.md`.

| | Step 4 (`f2144b981b67a00d`) | Step 5 (`d027f5d1d103502e`) |
|---|---|---|
| `dictated-implied-if-en` passed | 19/20 | 17/20 |
| `dictated-correction-bin-en` passed | 19/20 | 17/20 |
| Eggs runs with a part naming both things | 6/20 | 6/20 |
| Answers refused | about 2 in 107 calls | 4 in about 47 |

The compare script flags no case.

- **The joined part comes from the main model.** Every eggs run with one asked "Which of these items are eggs or
  butter?". That asks about one group, which the quarantined model is right to answer as one thing.
- **All three eggs failures followed that question:**
  - Two asked the user which item was which.
  - One asked the quarantined model for "butter" as a new row text and passed that `⟦T⟧` to `add_items`. The marked
    text made a card wait, and the eval cancelled it.
- **Refusals, from the runtime log:** 3 `part_missing` and 1 `part_repeated`. Splitting a phrase means copying single
  words out of it, and that went wrong more often.
- **The bin case's three failures are unrelated:**
  - Two are reply wording ("sunscreen and snacks, the sunscreen and the snacks").
  - One found the items by exact search and deleted the right two. It never asked the quarantined model, so there
    was no mark and no card, which the case expects.

The agent proposed, as "option 2", a sentence in `ask_quarantined_model`'s description telling the main model to name
each thing on its own in the question. The owner declined it.

## The change

`supabase/functions/chat/tools/quarantined/constants.ts` and its test are restored from `15d389b` (step 4). The
sentence, its JSDoc paragraph and its test assertion are gone.

Prompt `d027f5d1d103502e` → `f2144b981b67a00d`, which is step 4's, measured on 2026-12-07 at 19/20 for both cases.
