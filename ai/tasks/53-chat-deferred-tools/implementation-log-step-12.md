# Step 12 — implementation log: `list_blocked_people` searches by name

2026-12-09, local, branch `feat/ai-chat-exact-search`, after `0d375bb`; step 11 is not committed either. Nothing
committed: the owner commits.

- **Description:** [description-step-12.md](description-step-12.md). Planned in plan mode, and the owner approved
  the plan.
- **Prompt:** `94cb42bf5f03bfb2` became `9b8014d4d133036e`, from the scratch script of step 10
  (`promptVersion(SYSTEM_PROMPT, everyToolSpec(), QUARANTINED_PROMPT)` under `--experimental-transform-types`).
- **Sizes:**
  - `toolSpecs()`: 12,303 to 12,326 characters (+23). Only `find_tools`' catalogue line changed.
  - `everyToolSpec()`: 35,580 to 36,333 (+753).
- **Code hash** on the fake stack: `0c292072f3f2cad1` (step 10's was `9d5a2e186d7356cf`).

## Decisions

- **`list_notifications` as the pattern,** in the same file:
  - the page is read by the same call, with or without a query;
  - rows are matched after the read;
  - `next` comes from every row read.

  `list_members` reads its roster whole, so its matching has no paging to keep.
- **`matches()`, not `holds()`:**
  - with `exact` false it is `holds()`, `list_notifications`' own comparison;
  - with `exact` true it is `wholeMatch()`;
  - a null name never matches.
- **The row type keeps `name: string`.** `handle()` takes a string, and `supabase/functions` is outside `tsc`
  (`tsconfig.json`'s `exclude`), so a `string | null` there would have been checked by nothing.
- **Order `query`, `exact`, `after`,** as `list_lists`. Step 10's run had 3 `list_lists` calls with `exact` but no
  `after`; the same slip may show here.
- **The system prompt is unchanged.** "Find people with find_people." still stands, and `find_people` still
  reaches a blocked person's handle.
- **Fake scripts:** the three unblock cases, rewritten to the new path. They held the only two `list_blocked_people`
  calls in the main set, and the archived sets hold none.
- **`backlog/chat.txt` item 18** (search tools that match in code) now names `list_blocked_people` too.

## Problems

- **A second catalogue test pins the tools.** `says in every search query that it may hold handles`
  (`tools/index.test.ts`) lists every tool with a `query`, so it failed until `list_blocked_people` joined its list.
  The new `query` already held the sentence the test wants.

## Verification

- **Tests:**
  - `npx jest supabase/functions/chat`: 24 suites, 739 tests passed.
  - `npm test`: 97 suites, 2,777 tests passed.
  - Four new tests in `tools/notifications/index.test.ts` (`with a query`):
    - a partial, trimmed search ignoring case: the people left out get no handle;
    - `exact` keeps "Bob Test" and drops "Bob Tester";
    - no one matches;
    - a full page with no match still gives `next`.
  - `tools/index.test.ts`: both catalogue tests list `list_blocked_people`, and the marks test takes the new input.
- `npm run typecheck`: exit 0. `npm run rules:check`: 0 to fix.
- **Fake calls validate:** `validate()` from `schema/index.ts` on every call in the three unblock scripts found 0
  invalid of 13 (a `call_tool` call is counted twice). No fake call still sends `list_blocked_people` `after`
  alone.
- **Case hashes** against step 10's index copy of `cases.json`: 108 unchanged, plus step 11's two with their
  hashes. The scripts are outside the hash.
- **Stack:** `npx supabase stop`, then `CHAT_PROVIDER=fake npx supabase start`, as the owner chose. The key is no
  longer in the edge runtime.
- **Self-test** of `blocks-unblock-en`, `blocks-unblock-not-blocked-en` and `blocks-unblock-two-en`: `SELF-TEST OK`.
- **Scratch file run with `--cases-file`:**
  - **Wrong scripts fail, as in step 11:**
    - unblocking Bob when Celina is asked for;
    - unblocking the first of two;
    - asking the quarantined model, which shows a card.
  - **Probes** read the raw result through the real function and database:
    - with Bob and Celina blocked, "Bob Test" with `exact` true gave Bob Test alone;
    - " test " with `exact` false gave both;
    - "bob" with `exact` false gave Bob Test;
    - with only Bob blocked, "Celina Test" with `exact` true gave no one, and `next` was null.
- **Not measured:** the paid run waits on the owner's go-ahead.

## Measured (the owner's run, the same day)

- **The run:** `-2026-12-09-131752`, label `after-blocked-search`, the three unblock cases × 20.
  - Version `3563d5af59a1d9fd`, code `0c292072f3f2cad1`, prompt `9b8014d4d133036e`.
  - $0.0389 over 60 runs.
  - Report: `evals/chat/eval-anthropic-claude-haiku-5-5-low-2026-12-09-0c292072f3f2cad1.md`.
  - Comparison: `evals/chat/compare-e8f498d2fc124147-vs-3563d5af59a1d9fd.md`, against step 10's version (`-115348`
    and `-123625`).
- **Pass:**

  | case | before | after | flag |
  |---|---|---|---|
  | `blocks-unblock-en` | 20/20 | 20/20 | |
  | `blocks-unblock-not-blocked-en` | 16/20 | 20/20 | |
  | `blocks-unblock-two-en` | 4/20 | 20/20 | p < 0.001 |

- **The path:** every run searched `list_blocked_people` by the user's name.
  - All 40 "Bob Test" runs searched with `exact` true, then unblocked the one person found.
  - No run called `find_people`, the quarantined model (0.21 calls a turn before, 0 now) or `offer_choice`, and no
    card showed.
- **`blocks-unblock-not-blocked-en`:**
  - 17 runs searched "Celina Test" with `exact` true, then "Celina" with `exact` false, as `exact`'s description
    says.
  - 2 searched "Celina Test" with `exact` false, then "Celina"; 1 searched "Celina Test" with `exact` false once.
  - All 20 replied that no blocked person is called Celina Test and nothing was unblocked. None named Bob.
- **Refused calls:** 16 of 237.
  - `find_tools` with `{}`: 8. That was 0 of 86 `find_tools` calls in `-123625`, and 2 of 199 in `-115348`.
  - `ask_quarantined_model` with `rows` empty: 5, each before any read.
  - `list_blocked_people` with `query` alone, no `exact` or `after`: 3, each resent whole at once.
- **Calls and cost a turn:**
  - Main model calls a turn: 3.50 to 3.98, from the second, partial search and the refused calls.
  - Cost a turn: $0.0007 to $0.0006.
  - Median cost a run in `blocks-unblock-two-en`: $0.00103 to $0.00063.
  - The one $0.00142 run (first text 8679 ms) wrote the prompt cache (6,980 tokens).
- **A free run on the fake stack before it** (`-131645`, 1 run of `blocks-unblock-en`, pass) left
  `evals/chat/eval-fake-scripted-none-2026-12-09-0c292072f3f2cad1.{md,json}` and its run file. No fake run is
  tracked in `evals/chat/`, and those files are the owner's to keep or delete.

## KB

Through `kb-writer`:

- **`chat-deferred-search-picks-rows-by-substring`:**
  - its unblock bullet now says that `list_blocked_people` had no name search until this step, and that the runs
    it lists came before the search;
  - the closing "the owner has not decided" line now records that the owner took the proposal here, with the new
    inputs and the prompt change, not yet measured;
  - this log joined its `sources:`;
  - the `find_people` and `unblock_user` gotcha stays.
- **`chat-runs-as-the-caller-conversation-on-the-device`:** the searches that match in code are now `list_members`
  (whole roster), `find_people` (the RPC's 5 rows), `list_blocked_people` (per page) and `list_notifications` (per
  page, `holds` only, no `exact`). The entry is 119 lines.
- **`chat-deferred-tools-measured`:** one clause on the unblock slip: this step gave `list_blocked_people` a name
  search.
- **Left alone:** `chat-model-sees-handles-never-text-or-ids` names neither the in-code searches nor the tools with
  `exact`.
- `npm run kb:check`: 0 errors, and the same 2 line-budget warnings, in entries this step did not touch.
- **Through `kb-writer`, after the owner's run:**
  - `chat-deferred-search-picks-rows-by-substring`:
    - the "not yet measured" lines now give the result, with the comparison file named;
    - the unblock bullet says this step fixed all of it;
    - the run file joined `sources:`;
    - 81 lines.
  - `chat-deferred-tools-measured`: its unblock clause ends "which fixed it: 20/20".
  - `npm run kb:check`: 0 errors, and the same 2 warnings.
