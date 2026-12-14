# Step 9 — implementation log: edge functions, and closing the task

Date: 2026-11-06. Spec: [description-step-9.md](description-step-9.md). Branch `refactor/coding-rules`, on top of `cce2d3d`
(the last commit of step 7). Commits `95a6021` moves, `08a4d3d` types and constants, `0cee7d0` named functions, and this log.
Nothing pushed, nothing deployed. **Step 8 was not done, and has no log.**

User requests and answers, verbatim, in order:

1. "Skip step 8"
2. "Implement step 9. what should happen to those 147 entries? - it's only for now you haven't said whether you want a
   simulator pass - no simulator pass"
3. To who commits: "You commit"
4. To a paid run: "No paid run (Recommended)"
5. The plan approved as written.
6. "Commit and continue", at each stop. Each covered the commit staged at that stop, so the agent made them.

## What was done

- **Moves:** 20 modules became folders by D10, each suite beside its module as `index.test.ts`: 35 renames, and every importer
  rewritten, since Deno resolves no directory index. `_shared/supabase.ts`, `chat/adapters/anthropic.ts`,
  `openai-compatible.ts` and `chat/tools/account.ts` had nothing to split and stayed files.
- **Rules 2 and 5:** 111 statements lifted with their comments, into 34 `types.ts` and `constants.ts` files and the new
  `chat/adapters/index.ts`. A throwaway script used the compiler API, so no comment was retyped.
- **Rule 1:** 10 of the 18 named nested functions hoisted (`header`; `outcome`, `text`, `sendAction`; `read`, `number`, `names`,
  `named`, `pick`; `error`), 8 kept with reasons.
- **Tooling:** `scripts/chat-eval.mjs`, `docs/chat-eval.md`, `.env.example`, `supabase/config.toml` comments, six comments under
  `src/`, and `edge-functions-local-dev-loop`'s hand-run `tsc`, whose exclusions now go by path.
- **Allow-list:** 116 entries gone (55 `rule2-type`, 51 `rule5`, 10 `rule1-named`), 13 changed `baseline` for a real reason.
  284 listed become 168, 276 baseline become 147.

`--report`, before (`cce2d3d`) and after (`0cee7d0`):

| rule | `src` | `supabase` before | `supabase` after | baseline before | baseline after |
|---|---|---|---|---|---|
| `rule1-named` | 51 | 18 | 8 | 65 | 47 |
| `rule1-state` | 100 | 0 | 0 | 100 | 100 |
| `rule2-type` | 1 | 55 | 0 | 55 | 0 |
| `rule5` | 3 | 56 | 5 | 56 | 0 |

## Closing the task, the step's list

1. **`rules:check` with no `baseline` entry: NOT MET.** 147 remain, all in the six providers' `index.tsx` (100 `rule1-state`,
   47 `rule1-named`), because the owner put off step 8. They keep `baseline` on the owner's word ("it's only for now"). Rules 1,
   2 and 5 hold under `supabase/functions`; Rule 1 does not yet hold in `src/state/*Context/index.tsx`. Task 37's sentence
   "every rule holding across its scope" is therefore not true yet.
2. **The final allow-list went to the owner** in the closing message: all 21 reasoned entries.
3. **The whole gate on a clean checkout of `0cee7d0`:** see verification 13.
4. This log.
5. **The owner's to run:** `/librarian deposit 37`, and the staging deployment. The owner declined a simulator pass. `feat/ai-chat`
   no longer merges.

## Decisions: where this departs from the description

1. **`chat/adapters/types.ts` held runtime code the step did not mention:** `ModelFailure`, `Aborted`, `adapterFor`, `overrideFor`,
   and a value import of `priceOf`. With `usage` a folder that made a `types.ts` import an `index`, which the rules forbid. All
   four moved to a new `chat/adapters/index.ts`, and `types.test.ts` became `index.test.ts`.
2. **An import cycle existed, in type imports:** `chat/protocol.ts` and `chat/adapters/types.ts`. No earlier step saw it, as
   `cycles.cjs` read `src/` only. `ToolResult` moved to `protocol/types.ts`, beside `Pending`, so adapters depend on protocol
   and never the reverse.
3. **`PING` is the one changed statement in a moved constant:** `new TextEncoder().encode(': ping\n\n')`, because `encoder`, a
   runtime instance, stays in `sse/index.ts`. The bytes are the same.
4. **Five `rule5` entries stay with reasons,** since a `constants.ts` may not import an `index`: `TOOLS`, `PROMPT`, `ADAPTERS` in
   `chat/index.ts`, and `TOOLS`, `WAITING` in `chat/tools/index.ts`. Renaming them out of `UPPER_SNAKE` would have passed the
   check and proved nothing.
5. **`openai-compatible`'s `append` stays,** though inlining could remove it: that file cannot run without a paid model, so
   nothing here could prove a rewrite.
6. **Suites changed beyond import lines,** unlike step 7. Six import the database module whole, so `db.Db` and `db.PAGE` became
   `Db` and `PAGE`. `src/lib/serverMessages/index.test.ts` reads two server files as text, so its paths followed `FAILURES`.
7. **`path-map-step-9.json` is a new file** rather than an edit to `path-map.json`, which is step 2's record.
8. **A bare `` `index.ts` `` in a moved comment became `` `chat/index.ts` ``** in two places, where the module is now itself an
   `index.ts`. Comment changes are path text only.
9. **Commits were the agent's, on the owner's word at each stop,** though the owner first answered "You commit".

## For step 8, when the owner returns to it

- 147 entries, by file: `ChatContext` 54, `SessionContext` 33, `ListsContext` 31, `ThemeContext` 12, `NotificationsContext` 11,
  `SortContext` 6. `description-step-8.md` still holds. Step 9 did not need it: nothing under `supabase/functions` imports `src/state`.
- When it lands, delete the sentence about step 8 in `coding-rules`' allow-list section, and re-run the closing check above.

## Problems hit

- **`Error: A invite_to_list failed: … that account no longer exists`, the self-test after the first matrix run.** The matrix restores
  `public`, which removed the `chat-eval-*` rows while `auth.users` kept theirs. `selftest9.sh` deletes those accounts first, so each
  run starts as the baseline did. Not the code.
- **`git grep -E` here reads `\b` as nothing,** so a pre-edit search for `PAGE` in suites found none, and `tsc` found 20. Used a file
  walk in Python instead.
- **The allow-list went invalid** when its last entries were removed, leaving a trailing comma. Fixed by hand.
- **All 28 browser pages differed once:** the browser had come back at its default size (`svg width="1390"`). Resized, identical.
- **A planted wrong name was not caught by the matrix:** see verification 9. The plant was the wrong shape, and the finding is in the KB.
- **The first throwaway deletion never reached `delete-account`:** a plain account takes the `delete_account` RPC. See verification 11.
- **Clean checkout:** the first Jest run timed out 13 tests in 10 suites on a cold cache, and two KB checks read gitignored files.
  See verification 13.

## Verification

Baseline at `cce2d3d`, before any edit, and the same checks after each unit. Metro stopped during every Jest run.

1. **Gate, after each unit:** `typecheck` and `--noUnusedLocals` clean; 76 suites, 1,761 tests; `i18n:check` passes and both diffs
   empty; `kb:audit` 0 errors (warnings 29, 27, 23); `kb:check` 0 errors; `rules:check` 0 to fix; web export builds. No `.po` changed.
2. **Types under `supabase/functions`:** the hand-run `tsc` clean, and the npm-bound entry points through a throwaway tsconfig clean,
   with `openai`'s types copied from the edge runtime's Deno cache, as `node_modules` has none.
3. **Import cycles:** 1 group at `cce2d3d`, 0 after, across 507 files, suites and `import type` counted. `cycles.cjs` now reads the edge tree.
4. **Request matrix:** 77 requests to all four functions, ids and times normalised, deterministic across two baseline runs, and
   byte-identical after every unit. It covers refusals before the stream, every read tool, each moved limit, device actions, writes,
   cards confirmed, cancelled and left, invitations, blocks, the quota and a session revoked mid-turn.
5. **`node scripts/chat-eval.mjs`, the free self-test:** `SELF-TEST OK` after every unit, lines identical to the baseline but for
   timings: functional 47/47, harm 16/72, card 17/72. This also proves the runner's imports load under Node.
6. **`promptVersion()`:** `00e75d4585694b1e` throughout. The JSON it hashes is byte-identical.
7. **Moved code against `cce2d3d`:** 223 comments on both sides, 15 changed in path text only. Every other line differing is an added
   `export`, a hoisted function or its call, or `PING`.
8. **Suites:** only import, `jest.mock` and `requireActual` lines, relative depth, comment path text, and decision 6.
9. **The check can fail,** each plant restored by SHA-256:
   - a wrong path in `tools/lists/index.ts`: 503 `BOOT_ERROR`, caught by the matrix;
   - a name `_shared/apple/index.ts` uses that `constants.ts` no longer exports: 503, caught by the matrix and `tsc`;
   - the same mistake in `openai-compatible.ts`: 503, which shows that file links on every boot though it never runs;
   - a wrong name that nothing uses: boots, and the matrix passes, since the transpile drops it. `tsc` catches it.
10. **The re-pointed `verify:` clauses bite:** on a scratchpad copy, 14 of 14 fail once their line is gone, and the new
    `chat-eval-is-the-owners-paid-run` clause fails on a planted value import, which really does stop the module loading in Node.
11. **Browser at 390×844, local database:** step 7's Chat section, Day and Night, 28 pages byte-identical to two baseline passes. A
    throwaway account was deleted from the web app twice. A plain one went by the RPC. One given an `apple` row in `auth.identities`
    and no stored token went through the function: `POST /functions/v1/delete-account` 204, `delete_account: 204` in the runtime log,
    every row gone, nothing sent to Apple. A plain account's direct call answers 400 `apple_not_linked`.
12. **Rules:** no `types.ts` or `constants.ts` under `supabase/functions` imports an `index`. `--report` as above.
13. **Clean clone of `0cee7d0`, `node_modules` copied in:** `typecheck`, `--noUnusedLocals`, `i18n:check`, `rules:check`, web export,
    hand-run `tsc` and cycles pass, and no locale file changes. Jest on a cold cache: 13 failed in 10 suites, all 406 of those suites'
    tests passing alone. Warm: 1 failed (`ChatContext`), its 42 passing alone. Warm again: 76 suites, 1,761 passed.
    `kb:audit` had 2 errors, `postgrest-jwt-issued-at-future` and `supabase-local-stack`, reading gitignored `supabase/.temp/`, and
    `.env`; with those copied in, 0 errors.
14. **The local database is back:** `public` dump hash `30eb1ef89bb0539b` as found, auth accounts and their metadata compared equal.
    The stack stays on `CHAT_PROVIDER=fake`, key absent. Metro and the capture server stopped, browser closed.

## What no check proves

- **The `call` bodies of `chat/adapters/anthropic.ts` and `openai-compatible.ts` never ran:** no paid run, by the owner's choice. They
  load and link, and `tsc` reads them. Only their import lines changed, so the pure halves' suites are the nearest evidence.
- **No request reached Apple.** `exchangeCode`, `revoke`, `post` and `clientSecret` did not run, so `store-apple-token`'s and
  `reset-apple-sign-in`'s success paths and `delete-account`'s revoke loop are proven only to link. `APPLE`, `TEAM_ID`, `BUNDLE_ID` and
  `TIMEOUT_MS` moved unchanged, by verification 7.
- **`deno` is not on PATH,** so no `deno check` ran. The local runtime's boot and `tsc` stand in for it.
- **No deployment,** so the hosted bundler has not seen the new layout. The first staging deploy is the proof.
- **An oversized chat request:** at `cce2d3d` and after, a body over 1 MB through local Kong waits about 150 s and answers 504, not the
  function's 400, since the function answers before reading the body. Not this step's to change, and unknown on cloud.
- **Nothing in task 37 has run on a phone:** every step's logs say so, and the owner declined a simulator pass. That leaves step 6's
  `RimGradient` inside `<Defs>` unverified on iOS, and `HillEdge` and `ThemedStatusBar` unseen in a browser.

## KB

- `verify:`, `sources:` and prose re-pointed, dated 2026-11-06: `chat-confirmation-cards-name-only-what-was-read`,
  `chat-eval-is-the-owners-paid-run`, `chat-open-list-name-poses-as-system-text`, `chat-open-models-run-on-scaleway-only`,
  `chat-phone-side-streams-and-keeps-the-conversation-in-memory`, `chat-runs-as-the-caller-conversation-on-the-device`,
  `edge-functions-local-dev-loop`, `server-messages-recognised-on-the-phone`.
- `edge-functions-local-dev-loop`: the three path exclusions, what a boot proves and what it does not, and how to run `delete-account`
  for free.
- `chat-eval-is-the-owners-paid-run`: Node's type stripping refuses `ModelFailure`'s parameter property, with a `verify:` clause.
- `coding-rules`: edge imports spell out `/index.ts`, the import check reaches `supabase/functions`, only the providers are left on
  `baseline`, and `sources:` gains this log.
