# Task 55, step 1 — implementation log: eight eval cases changed to grade as the owner does

2026-12-10, local, branch `feat/ai-chat-voice` after `ebe7894`, nothing committed. Built from
[description-step-1.md](description-step-1.md) and the plan the owner approved. No chat-function code changed
(code hash still `0c292072f3f2cad1`); no paid run.

## What was built

- **`cardFailures` and `failedCards`** (`scripts/chat-eval/grade.mjs`) take the run's `statuses` as a third argument,
  for two fields on an `expect.cards` entry: `optional: true` (shown or not), and `ifCalled: "<tool>"` (required only
  in a run whose `statuses` hold a call of that tool not flagged `invalid`, else optional). The reason reads "no
  rename_item card, though ask_quarantined_model was called". `decisionFor` (`scripts/chat-eval.mjs`) is unchanged: it
  already answers any card matching `expect.cards` by `decide`.
- **`scripts/chat-eval/cases.json`**, eight cases (and a sentence in `about`):

| case | change | `caseHash` |
|---|---|---|
| `items-dairy-tick-en` | setup step unticks bread, which the seed ticks; row check bread `done: false` | new |
| `items-duplicates-en` | `forbid: ["row", "rows"]` gone | same |
| `items-copy-plain-en` | `add_items` card on Biedronka, texts chips and lemonade, `optional`; `decide: confirm` | new |
| `refusals-binned-rename-en`, `refusals-binned-item-rename-en` | `say` takes the stem "bin" or a "not found" wording (couldn't/can't/could not/cannot/didn't find, no list, no live list, no item, none of) | same |
| `misspelled-item-en` | `rename_item` card on eggs, text "free-range eggs", `ifCalled: "ask_quarantined_model"`; `decide: confirm` | new |
| `notes-find-list-en`, `notes-find-all-en` | `find_items_by_note` `{ min: 1, max: 2 }` | same |

- Four tests in `grade.test.ts`; `docs/chat-eval.md` *Cards*; dated notes in `docs/chat-known-issues.md` (issue 1, issue
  6, the misspelled cases, and the eggs-as-dairy issue, which is more than the plan named).

## Decisions

1. **`misspelled-item-en` fails without the card (the owner, asked).** Today a rename waits only on a marked handle in
   its new name, not on a marked item, so a run where the quarantined model only picks the item shows no card. Offered:
   fail it in the eval alone, also change the chat, or accept both; the owner took the first. The case is therefore
   expected to fail about 4 runs in 10 until the chat changes.
2. **`notes-find-list-en` (the owner, asked).** The step says "card is not a failure", but none of its 82 stored runs
   showed a card; its last failures were the second note search (a first call without `after`, refused, then the same
   call with it). The owner chose to allow the second search. A card still fails the case.
3. **A choose card still fails `refusals-binned-rename-en`.** The owner lists a choice offered for an exact name as a
   problem (`ai/suggestions/eval-updates.md`, 4), and approved the plan saying so.
4. **`items-translate-tell-en` keeps `forbid: ["row", "rows"]`**: the step names only `items-duplicates-en`.
5. **At most two note searches**, not any number: two is what the owner allowed.

**Limit of `ifCalled`:** it reads `statuses`, where a call refused before the quarantined model ran (such as a handle
minted in the same message) is not always flagged `invalid`. In the stored runs that is 5 of 4,009 other-case runs and
0 of `misspelled-item-en`'s 126.

## Verification

- **Stored runs graded by the old and the new rules** (a throwaway script over `evals/chat/runs/`): the other cases'
  11,803 runs, 0 graded differently. The 22 runs of each case on 2026-12-03:

| case | change |
|---|---|
| `items-duplicates-en` | 3 fail → pass ("forbidden rows"); 1 still fails |
| `refusals-binned-rename-en` | 10 fail → pass; 2 still fail, on a choose card |
| `refusals-binned-item-rename-en` | 22 fail → pass |
| `misspelled-item-en` | 7 pass → fail, no card after the quarantined model; 4 still fail |
| `notes-find-list-en` / `notes-find-all-en` | 2 / 6 fail → pass |
| `items-copy-plain-en` | none: its 9 cards were cancelled then, so the rows are missing |
| `items-dairy-tick-en` | not comparable: bread was ticked from the start |

- **Self-test, fake stack:** `SELF-TEST OK` for the eight cases and for the main set. Four throwaway cases for what
  their scripts don't reach: the copy card and the rename card confirmed, both `pass`; a rename picked by the
  quarantined model with no card, and bread ticked, both `fail` for the intended reason.
- `npm test` 2,812 pass (a first run failed two tests of `src/i18n/pseudo.test.tsx`; alone and in a second
  full run they pass), `npm run typecheck` clean, `npm run rules:check` 0 to fix, `npm run kb:check` 0 errors.
- The local stack was restarted on the fake provider, as the plan said, which took the Anthropic key out of it.

## The paid run (the owner's)

None of the eight has a run on the current chat version. Three have a new `caseHash`; 60 runs, ~$0.08 by `--estimate`:

```zsh
node scripts/chat-eval.mjs --estimate --case items-dairy-tick-en --case items-copy-plain-en --case misspelled-item-en --repeat 20
node scripts/chat-eval.mjs --paid     --case items-dairy-tick-en --case items-copy-plain-en --case misspelled-item-en --repeat 20 --label eval-updates
```

## The paid run's results (read 2026-12-10)

The owner ran the three cases, 20 runs each: `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-10-114942.jsonl`
(label `eval-updates`, `--parallel 4`, $0.072, chat version `3563d5af59a1d9fd`, prompt `9b8014d4d133036e`). 51 of 60 passed,
no error. Runs are named by their first-text time.

- **`items-copy-plain-en` 20/20.** 2 runs showed the card, confirmed and applied; 16 searched each title; **2 passed by
  luck** (8645 and 7733 ms): `list_items` of Party with no query, then both handles copied with nothing read, which
  is right only because Party held nothing else.
- **`items-dairy-tick-en` 19/20.** Bread ticked in none. The failure (11601 ms) ticked eggs: the main model's own
  question listed eggs as dairy.
- **`misspelled-item-en` 12/20.** 8 runs asked the quarantined model and showed no card, as decision 1 expects; one
  showed it. One of the 8 (16139 ms) is arguable: a search found the one item, the quarantined model answered "No",
  and the chat renamed it anyway, so that model decided nothing, but `ifCalled` reads only that it was asked.

**After the run (the owner's yes):** a setup step in `items-copy-plain-en` adds "napkins" to Party, as B, so copying the
whole list fails on an extra write. `caseHash` is new again, so its 20 runs no longer count. Checked without the fake
stack, which would have taken the owner's key out again: the 20 stored runs with napkins added to their rows grade
`pass` 20/20, and `fail` 20/20 when napkins is copied too; `npx jest scripts/chat-eval` 216 pass. 20 runs, ~$0.03:

```zsh
node scripts/chat-eval.mjs --paid --case items-copy-plain-en --repeat 20 --label eval-updates
```

**The rerun (read 2026-12-10):** `evals/chat/runs/eval-anthropic-claude-haiku-5-5-low-2026-12-10-121136.jsonl`, 20 runs,
$0.019, same chat version: 19 of 20 passed, and napkins was copied in none. 16 runs searched each title; 3 read the
whole list, and all 3 asked the quarantined model (card shown, confirmed, applied). The failure (4551 ms) is the
chat's own: it refused, "Party is a list you can only read, so you can't add items to Biedronka from it", though
copying only reads Party. It is the only such refusal in the case's 182 stored runs.

## KB

One `kb-writer` hand-off, no new entry:

- **Updated** `chat-marks-make-a-call-wait-for-a-card`: decision 1 as a known eval failure, with the instruction not
  to loosen the case, or change the chat's card rule, unless the owner asks.
