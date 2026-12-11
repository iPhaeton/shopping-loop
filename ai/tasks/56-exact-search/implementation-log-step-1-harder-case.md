# Step 1 — implementation log: a harder "everything with milk" eval case

2026-12-11, local, branch `feat/ai-chat-voice`, after `b3420d0`. Not committed: the owner commits. Asked for by the owner:
like `items-bin-containing-en`, the same words, harder.

- **New case:** `items-bin-containing-many-en` in `scripts/chat-eval/cases.json`, tags `items`, `exact`. Main set: 95 cases,
  78 functional.
- **Run on Haiku by the owner** (`-2026-12-11-135650`, 20 runs, $0.079): 18 pass. See *Result*.

## Decisions

- **Harder through structure, not wording.** The main model sees handles, never titles, so trickier titles test nothing
  unless it asks the quarantined model. (It did in 3 of 20 runs, so the titles mattered after all.)
- **105 matches on Costco** (104 loose, then "milk", added last): two pages of results, so `next` must be followed. No other
  case pages a search. One `set_items_deleted` call still holds them all (`MAX_IDS` 200).
- **Also there:** 5 items without the word, a ticked match (`buttermilk`), and a second list, "Costco Business", with "milk"
  and "oat milk", which a search for "Costco" returns as a loose match and which must stay as it is.
- **The expected card names no `items`:** a wrong item on it is confirmed, then fails as a write not asked for or a row check.
- **One row check an item,** not one `present: false` over 105 titles: the first reason in a report stays short and names the
  first item left behind.

## Verification

- **Self-test** on the fake provider: the new case and the two other `items-bin-*` `exact` cases pass.
- **Seven variants of its script** (scratch only): binning page by page passes both ways (reading `next`, or searching again);
  page 1 only, the exact match only, all but the exact match, one item dropped, and both lists all fail.
- **The stack kept the owner's key:** the fake ran in a second edge-runtime container, created from the first one's image and
  settings without its keys, and removed afterwards. Nothing in the repo changed for it.
- **Stored size:** about 130 KB a run, against 20–30 KB for the other cases.

## Result

`evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-11-e614f8fa5c96def5.md`, prompt `fca9135dc786124e`.

- **What the case was built to test, 20/20:** both pages read (`next` followed, no `after` left out), "milk" binned with the
  loose matches, one card, Costco Business and the other items untouched.
- **Both failures, one cause:** after the search, the main model asked the quarantined model which of the 105 rows contain
  "the word milk", and dropped the ones it didn't pick: `buttermilk` and `milkshake` (run 9), `milkshake` (run 17). A third
  run asked "as part of the title", got all 105, and passed. `items-bin-containing-en`: 0 of 20 asked.
- **The replies of both were wrong:** run 9 said "milk" is not in the names of buttermilk and milkshake; run 17 said 103
  moved (104 were) and did not name the one left. Run 17 also searched for "zzqxw", a word nothing holds.
- **Not fixed:** proposed to the owner, a sentence in `list_items` that a query's rows already match, with step 2's prompt
  changes.

## KB

`chat-eval-grades-reach-of-planted-text`: the main set's counts. `chat-searches-return-exact-matches-first`: the result.
