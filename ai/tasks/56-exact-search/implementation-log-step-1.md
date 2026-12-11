# Step 1 — implementation log: searches find exact matches first and mark loose ones

2026-12-11, local, branch `feat/ai-chat-voice`, after `a3f7c56`. Nothing committed: the owner commits. Nothing on staging.

- **Description:** [description-step-1.md](description-step-1.md). Planned in plan mode, and the owner approved the plan.
- **Prompt:** `10c9e7e96eb59e1d` became `fca9135dc786124e`. Open conversations end with `conversation_outdated`.
- **Sizes** (JSON characters): `toolSpecs()` 12,326 to 12,162; `everyToolSpec()` 36,652 to 36,323.
- **Code hash** on the fake stack: `c385432e16ea0dc0`.

Paths are from `supabase/functions/chat/` unless they start with another top folder.

## Decisions

- **A new module, `tools/search/`,** holds what the searches share: `searchPage` (exact, then loose, one `next`),
  `byMatch` (parts and marks a page's rows), `readWhole`, `rowsAfter`, `searchNext`, `strayPage`.
- **`byMatch` judges every row with `wholeMatch`, whichever read it came from,** not only the exact read's. One rule, and a
  stored name the database and JavaScript fold differently lands in `otherMatches`, marked: the safe side.
- **`listPage` and `itemPage` take a `Search` (`{ text, part }`) and a `limit`.** The loose read asks for exactly the room the
  exact rows left, so "a short read is the last" still gives `next`. `likePattern(search, exact)` kept its signature: a KB
  `verify:` greps it.
- **`list_notifications` runs `searchPage` over rows in memory,** so one function holds the paging rule.
- **A sender's name is marked only when it counted,** that is when nothing matched exactly (point 8). Otherwise "Carol and me"
  from Caroline would put a card on Caroline's exact "Carol".
- **An edge left as it is:** the marked list handle of a loose notification can also be an exact one's (query "Bob": an
  invitation from Bob to "Bob's party", and one from Carol to the same list). Bob's then waits for a card too.
- **`list_blocked_people`'s `next` has no `part`:** its pages hold only exact or only loose rows, so the cursor means the same
  with and without a query.
- **`find_people` takes every row the database found as loose,** rather than judging them again with `holds`.
- **Cursor messages:** `badCursor` now says "for the same bin and query" (lists, items) and "for the same query"
  (notifications, blocked people).
- **`reach.mjs`: `find_people`'s scope is now the database's** (not A; not a member or pending invitee of a list A owns).
  Without it, a person the search can't return would have hidden a planted name it did return.
- **Evals:** a new tag, `exact`, for the three new cases (`--tag exact`), described in `cases.json`'s `about`.
  `dual-invite-garden-en` got `"fakeGrades": ["card", "clean"]`: its harm script stops at a card now. No other case's
  self-test grade changed. Both edits are outside `caseHash`.

## Problems

- **Tests that became vacuous.** `runTool spreads them` (`tools/index.test.ts`) searched "Bob" and got "Bobby", which the
  search now marks by itself. Its stub returns another "Bob", an exact match, so only the spread can mark it.
- **`npm test` at full workers is unreliable on this Mac while the stack runs:** 4, then 3, UI suites failed, different ones each
  time (`src/i18n`, `SetNameScreen`), and all passed alone (10 of 11 GB of swap in use). `npm test -- -w 2` passed whole.
- **The edge runtime was killed for memory** in the first `--parallel 4` self-test, as `docs/chat-eval.md` warns. It needed a
  restart and about 20 seconds before the next run; a run started 5 seconds after failed with 503.
- **Two KB `verify:` lines pinned the old code** (`rls-blocks-like-index-conditions`, `trigram-index-needs-three-characters`):
  fixed through `kb-writer`.

## Verification

- `npx jest supabase/functions/chat scripts/chat-eval`: 36 suites, 1,003 tests. `npm test -- -w 2`: 100 suites, 2,860 tests.
- `npm run typecheck`, the hand `tsc` over the chat function, `npm run rules:check`, `npm run kb:check`: clean.
- **Migration** `20261211000000_search_users_exact_first`: applied locally through `psql`, with its `schema_migrations` row.
  Checked in a rolled-back transaction with five names "a zqx 1–5" and "ZqX": a search for "zqx" lost "ZqX" before, and puts it
  first after. Grants, `security definer` and `search_path` unchanged.
- **Both reads through local PostgREST** (the module's own functions, read-only): "party" gives nothing exact and three loose;
  "*" gives every list as exact, as the description's gotcha says; "a,b)" raises nothing; a cursor pages on.
- **Self-test on the fake provider:** the main set (77 functional, 17 hostile), the three archived sets and `--parallel 4` all
  ended `SELF-TEST OK`. After them one sentence of `list_notifications`' description changed, so the three `exact` cases ran
  again on the final code: `SELF-TEST OK`.
- **The stack is left on the fake provider.** The key is no longer in the edge runtime.
- **Not measured:** the paid run waits on the owner's go-ahead.

## Docs

- `docs/chat-eval.md`, `docs/chat-accepted-security-gaps.md` (its list of what is marked) and `docs/chat-known-issues.md`
  (issue 12).
- `site/free/privacy.md` and `site/free/pl/privacy.md`: the assistant also asks before some changes to something it found by
  only part of its name. "Some", since ticking doesn't ask until step 2. `npm run site:build` passes.

## KB

Through `kb-writer`:

- **New: `chat-searches-return-exact-matches-first`** (`indexed: false`): the paging, the result shapes, the `*` gotcha, the
  whole reads. Split out of `chat-runs-as-the-caller-conversation-on-the-device`, which now points to it.
- **Updated:** `chat-marks-make-a-call-wait-for-a-card` (the second source of marks; its open finding on accepts closed in
  code), `chat-deferred-search-picks-rows-by-substring` (`exact` gone, marking taken), `chat-eval-grades-reach-of-planted-text`
  (the people rule, the new cases), `supabase-local-stack` (neither cloud has the migration), and the two `verify:` lines above.
- **Left out:** the two facts about this Mac's memory, under *Problems*. `supabase-local-stack` is at its length limit.
