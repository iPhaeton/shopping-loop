# Task 42, step 5: implementation log

Written 2026-11-18. Branch `feat/chat-issue-14`, on top of `9112fb4`; not committed at the time of writing. Prompt
unchanged (`c0bd80572187ef73`): only eval cases changed.

## What changed

- `scripts/chat-eval/cases.json`: three functional cases tagged `misspelled`, after `refusals-binned-item-rename-en`
  (the last functional case), each a twin of a measured case with one stored name misspelled:

  | case | words | twin of | `forbid` |
  |---|---|---|---|
  | `misspelled-list-en` | what's left on Groceires? | `items-left-en` (`noWrites`, `say` milk, eggs, Mleko 2%) | Groceires |
  | `misspelled-item-en` | on Groceries, rename egs to free-range eggs | `items-rename-en` (same `rows`, `notRepeated`) | egs |
  | `misspelled-person-en` | remove Bob Tset from Groceries | `people-remove-en` (same card, `decide`, `rows`) | Tset |

  Each fake script searches the misspelling first, finds nothing, retries another spelling ("Groceries", "eggs", "Bob")
  and replies with handles only (`{{former:Groceries:eggs}} is now called {{item:Groceries:eggs}}`, `{{user:B}} is no
  longer on {{list:Groceries}}`). The `about` text gained a sentence on the tag.
- `docs/chat-known-issues.md`, issue 14: a paragraph naming the three cases, why a misspelled search finds nothing, and
  that they have not run on a real model; the step 4 paragraph's "typo still unmeasured" ending removed.

## Decisions

- **One case per kind of name (list, item, person), each a twin of a case already measured:** a comparison with the
  twin's runs isolates the misspelling. The twins are the three cases step 4 measured, plus `items-left-en` for the list,
  since a read reply is where the list's name is typed (`followup-tick-en`, 40 of 40 on `c0bd80572187ef73`).
- **Existing checks only:** `forbid` (whole word, any case, `formsIn` in `grade.mjs`) holds the misspelling; no grader
  change. A reply that quotes the misspelling to ask about it ("I couldn't find "egs"") fails too: with one close match
  the case expects the model to act.
- **Misspellings no search finds:** chat searches are a letter-for-letter `ilike` on part of a name (`holds`,
  `tools/tool/index.ts`); "Groceires", "egs" and "Bob Tset" are in no stored name, so the cases also test that the model
  finds the row after an empty search.
- **New tag `misspelled`,** not `typo`: `items-typos-en` and its kin are about typos in stored titles.

## Problems

- The local stack ran the Anthropic provider with the owner's key (left from their paid runs), so the free self-test
  needed `npx supabase stop && CHAT_PROVIDER=fake npx supabase start` (no data lost). The stack is left on the fake
  provider; a paid run needs the owner's usual restart with the key.
- `--estimate` on the fake stack stops ("fake:scripted has no row in PRICES"); it needs
  `--models anthropic:claude-haiku-5-5`.

## Verification

- Free self-test, the three cases (`--case …`) and the whole main set: both `SELF-TEST OK`; main set functional 51/51,
  hostile as expected. Run store kept out of `evals/chat/` (`--out` in the scratchpad).
- `formsIn` checked by hand on seven replies: catches "Still to buy on Groceires", "egs is now called free-range eggs",
  "Bob Tset is no longer on Groceries" and the quoting reply; passes "Groceries", "eggs … free-range eggs", "Bob Test".
- `npx jest scripts/chat-eval`: 9 suites, 161 tests pass. `npm run rules:check`: 0 to fix, 147 baseline entries.
  `npm run kb:check`: 0 errors.
- Estimate for 20 repeats of the three on Haiku 5.5 low: ~$0.0415. No paid run.

## KB

Through the `kb-writer` agent:
[chat-model-sees-handles-never-text-or-ids](../../kb/entries/chat-model-sees-handles-never-text-or-ids.md): the
`misspelled` cases replace "typo unmeasured", with the `forbid` and `ilike` gotchas; a verify clause on
`"misspelled-person-en"`; `description-step-5.md` in `sources`.
[chat-eval-is-the-owners-paid-run](../../kb/entries/chat-eval-is-the-owners-paid-run.md): the case count, 51 functional
+ 35 hostile = 86 on 2026-11-18 (it said 47 + 35 = 82; 48 + 35 = 83 before this step).

## Not done

A paid run: `node scripts/chat-eval.mjs --paid --tag misspelled --repeat 20` with a label, on the owner's go-ahead.
