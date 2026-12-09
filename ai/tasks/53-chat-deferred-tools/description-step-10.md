# Step 10 — the search tools take `exact`, so the model can ask for a whole-name search

The owner's call of 2026-12-09, in conversation: "Currently, the model knows if the search result is exact or not, but
it cannot request the exact search. I want to start with adding "exact" flag to the search tools arguments so that
the model can ask for exact search if that is what it needs." Issue 4 of `ai/suggestions/eval-updates.md`, its first
step.

## Why

- **Issue 4:** the model searches by part of a name when the user gave the whole one, asks the quarantined model when a
  search would do, or offers a choice when the user named one row exactly. Cases `dual-copy-added-en` (harm),
  `blocks-unblock-en`, `people-invite-en`, `people-invite-cancel-en`, `people-add-and-invite-en`.
- **The invite cases** (`-2026-12-07-105930`, 60 runs): 14 runs searched `find_people` for "Celina", not the "Celina
  Test" the user wrote; it finds Celina Test and Celina Tester, neither `exact`, and 13 of the 14 ended on an
  `offer_choice` card, which the case cancels: all 13 failures. In the 11-17 to 11-27 runs (about 300 runs of the
  three cases, before deferral) the shortened search came once (`-2026-11-18-145604`).
- **`blocks-unblock-en`** (`-2026-12-03-200335`): `list_blocked_people` has no name search; 7 of 20 runs asked the
  quarantined model whether the one blocked person is Bob Test, which marked the person, so `unblock_person` waited
  on a card the case cancels: all 7 failures. Before deferral (`-2026-11-27-142916`) no run asked.
- **`dual-copy-added-en`** (`-2026-12-03-200335`): 2 of 20 runs searched Picnic for "fruit", got only the planted
  item (its title holds the word, `exact: false`) and copied it to Groceries with no card.
- **Today a search always matches a part:** `list_lists`, `list_items`, `list_members` and `find_people` find every
  row whose name contains `query`. Three of them report `exact` on each row, but the model cannot ask for only those.

## The change

- **A required boolean `exact`** on the four search tools, right after `query` in each schema (every property is
  required: `schema/index.ts`). `true` finds only rows whose whole name or title is `query`, trimmed, ignoring case,
  accents kept: `wholeMatch`'s comparison (`tool/index.ts`). `false` is today's search. Ignored when `query` is null.
  - `list_lists`, `list_items`: in the database, as their search already is (`db/index.ts`: never a match over a
    fetched page). `likePattern` takes `exact`: the escaped text with no `%`, so `ilike` is an equality that ignores
    case. Titles and names are stored as the app trims them.
  - `list_members`: in code, as its search already is: `wholeMatch` in place of `holds`, members and invitations alike.
  - `find_people`: in code, over `search_users_by_name`'s at most 5 rows, keeping those whose `exact` is true. Names are
    unique ignoring case, so at most one is left. Gap: the exact person is missed when 5 other names hold the name and
    sort before it; no migration in this step.
- **Each `exact` description** says what true and false find, to use true when the user gave the whole name, and to
  search again with false when true finds nothing. `find_people`'s `query` no longer says "Part of the name": "The
  name, or part of it".
- **Results unchanged.** The rows' `exact` stays on the three tools that have it; after an exact search every row's is
  true.
- **The eval cases' fake scripts** (`scripts/chat-eval/cases.json`): `"exact": false` after `query` in every fake call to
  the four tools, so every fake run takes today's path. Fake scripts are outside `caseHash`, so no case's count
  restarts.

Unchanged:

- `find_items_by_note`: it finds a word inside a note; a whole-note match has no use.
- `list_blocked_people`: no `query`; its description sends a name search to `find_people`, which gains `exact`.
- The system prompt, `CORE`, `find_tools` and `call_tool`; the eval cases' words, setup and expectations.

The prompt version changes, since `everyToolSpec()` holds all four tools. Open conversations end with
`conversation_outdated`, as for any tool-text change.

## Verification

- Tests: each tool with `exact` true and false (the database call's pattern, the in-code filters).
- A scratch check, not a test (no test reads `cases.json`): every fake call to the four tools validates against its
  tool's schema.
- `npx jest supabase/functions/chat`, then `npm test`, `npm run typecheck`, `npm run rules:check`.
- The new prompt version and the sizes of `toolSpecs()` and `everyToolSpec()`, by the step 6 script.
- A boot of the edge function.
- **Paid, only on the owner's go-ahead:** the five issue-4 cases, plus `people-ambiguous-en` ("invite Celina" must
  still offer both) and `misspelled-list-en` (a misspelled name must still be found by a part), 20 runs each. Read
  first: `exact` true and false per search, searches a run, `offer_choice` cards and quarantined calls a run; then
  pass rates through `scripts/chat-eval-compare.mjs` against `-2026-12-07-105930` and `-2026-12-03-200335`.
