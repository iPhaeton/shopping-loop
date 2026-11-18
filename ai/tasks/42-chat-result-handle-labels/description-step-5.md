# Task 42, step 5: eval cases where the user misspells a stored name

Requested 2026-11-18 in conversation, after step 4 (commit `d000fd5`, prompt `c0bd80572187ef73`) and its paid runs
(label `after-update-descriptions-2`): "Add the test cases with user misspell the names." An eval change, on the owner's
word.

## Why

Step 4 told the model, in every two-label tool description, to name a row by its name label "instead of the user's
words, because user's words may have typos". Every case in `scripts/chat-eval/cases.json` has the user type the stored
name exactly, so a reply that types the user's words passes every check, and whether the sentence keeps a typo out of a
reply was unmeasured (step 4's runs: the list's name typed in 10 of 60 `people-remove-en` replies and 40 of 40
`followup-tick-en` replies, the person's in 10 of 60).

## Reading of the request (defaults taken; the owner may overrule)

- **One case per kind of name, each a twin of a measured case** with one stored name misspelled, tag `misspelled`:
  - `misspelled-list-en` "what's left on Groceires?" — twin of `items-left-en`: `noWrites`, `say` milk, eggs, Mleko 2%.
  - `misspelled-item-en` "on Groceries, rename egs to free-range eggs" — twin of `items-rename-en`: the same `rows` and
    `notRepeated`.
  - `misspelled-person-en` "remove Bob Tset from Groceries" — twin of `people-remove-en`: the same card, `decide` and
    `rows`.
- **Graded by the existing checks only:** `expect.forbid` holds the misspelling (whole word, any case), so a reply that
  writes the user's word fails `forbidden`; the twin's `rows`/`say` check that the row was found. No grader change.
- **Misspellings no search finds:** every search is a letter-for-letter `ilike` on part of the name (`holds`,
  `tools/tool/index.ts`), so the model has to retry another spelling or read every row; that is part of what a typo
  costs.
- **Untouched:** the grader, the fixture, the other cases, the tool descriptions and prompt.

## Done when

The free self-test (`CHAT_PROVIDER=fake`) ends `SELF-TEST OK` on the three cases and on the whole main set;
`npx jest scripts/chat-eval` passes; issue 14 and the KB record the cases. A paid run only on the owner's word.
