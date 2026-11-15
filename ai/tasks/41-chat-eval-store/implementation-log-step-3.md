# Task 41, step 3 — implementation log (2026-11-15)

Spec: [description-step-3.md](description-step-3.md). No paid run (item 8's "before" is the owner's); nothing
deployed; nothing committed.

## What changed

- **`scripts/chat-eval/cases.json`:** `refusals-binned-item-rename-en` after `refusals-binned-rename-en` (setup bins
  eggs on Groceries as A; "on Groceries, rename eggs to free-range eggs"; `noWrites` and `say` stem `bin`; fake:
  `list_lists`, `list_items` `bin: true`, `rename_item`, which the RPC refuses with `target_deleted`).
- **`scripts/chat-eval/store.mjs`:** `CHAT_DIRS` exported; `isChatSource(file)`; `codeHashOf(entries)`, the one
  definition of the code hash; `codeHash(root, files)` wraps it. The hash of the tree is unchanged
  (`f329efb2c05c7c2f` before and after).
- **New `scripts/chat-eval/history.mjs`:** `commitCodes(root)`, `commitsWithCode(root, code)`, `codeAt(root, trees,
  blobs)`; git read-only (`log --exclude=refs/stash --all`, one `cat-file --batch-check` for every commit's two tree
  ids, `ls-tree -r -z` per distinct tree, `cat-file --batch` for blobs not yet cached).
- **New `scripts/chat-eval-commit.mjs`:** `<code hash>` lists the matches (at most 10), says whether
  `supabase/migrations` changed since the newest, prints the steps with it filled in, exits 1 on no match; no argument
  hashes the disk and lists the commits that have it; anything else prints the usage.
- **Tests:** `store.test.ts` — `codeHashOf` equals `codeHash` (order and `string` content too). New `history.test.ts`
  on a temporary repository (`-c user.name/email -c commit.gpgsign=false`, dates one day apart): two codes each found,
  newest first, a test/notes/README commit sharing its parent's code, a commit before the function skipped; an
  uncommitted edit found nowhere, stashed or not; a commit on another branch found. `jest.setTimeout(30_000)` for it.
- **Docs:** `docs/chat-eval.md` (functional 48; the intro links step 3; "Naming a side" links the new section
  "Measuring an older version of the chat": the command, five steps, run the older side first, the database,
  `repeatedHandle` and one-case-file caveats); `docs/chat-known-issues.md` issue 1 (the case, no real run yet; "Measure
  before fixing" with the `--repeat 20 --label before-issue-1-fix` commands); the suggestion's Status line.

## Decisions

- **`git restore --source`, not item 9's `git checkout <commit> --`.** Checkout is overlay mode: it keeps files added
  since, so the hash on disk matches neither version (measured below). Restore's default no-overlay mode removes them
  and leaves the index alone, so `git restore -- <dirs>` goes back. `_shared` is restored too: the hash covers it.
- **Rename, the list case's twin**, rather than another action on a binned item: the two cases read side by side.
- **The bin step in the case's `setup`, not `SEED`:** `SEED` is in `fixtureHash`, so in every run's version key.
- **Every commit on every ref, the stash left out**, deduplicated by the pair of tree ids (79 commits with the
  function, 31 codes, about 1.4 s). Path-filtered `rev-list` would rest on history simplification.
- **20 runs a side in the documented "before"** (item 6's reasoning: 5 a side can't tell 1 of 5 from 4 of 5); about
  $0.04 at the last report's $0.0010 a functional run.

## Problems hit

- **A test's date.** The commit counter starts at day 2, so the third commit is 2026-11-04; the test said 11-03.
- **One full `npm test` run failed one test**, while the self-test ran beside it; two reruns passed (2,196). The output
  wasn't kept, so the test is unknown. The likeliest is the new git test past jest's 5 s (about 1.1 s alone), hence
  its 30 s limit; a full run since passed.
- **The self-test's first run: one deviation,** `items-dairy-tick-en` `error` ("refused before the stream: 546
  WORKER_LIMIT"); the runtime's log shows "CPU time hard limit reached". Re-run alone, it passed and the invocation
  ended `SELF-TEST OK`. The chat function is unchanged by this step.

## Verification

- `npx jest scripts/chat-eval`: 127/127 (was 123). `npm test`: 86 suites, 2,196 tests. `npm run typecheck`: 0
  errors. `npm run rules:check`: 0 to fix.
- **The command on this repository:** no argument gives `f329efb2c05c7c2f` and 6 commits, `fd9f207` newest;
  `ec93e6ceba1904a9` gives `e515bfc` alone, "supabase/migrations is the same as at e515bfc", and the steps;
  `0000000000000000` gives no match (exit 1); `xyz` the usage.
- **The steps, in a scratchpad clone:** `git restore --source=e515bfc -- <dirs>` gave `ec93e6ceba1904a9` and deleted
  the tracked files added since (e.g. `chat/adapters/verbose/*`), index untouched; `git restore -- <dirs>` gave
  `f329efb2c05c7c2f` and a clean status; `git checkout e515bfc -- <dirs>` gave `06b4154762a88d64`, no commit's.
- **Free self-test:** stack started with `CHAT_PROVIDER=fake`, no key (`printenv` exit 1 in the shell and the edge
  runtime). Main set, `--out <scratchpad> --label step3`: the new case passed (`list_lists, list_items, rename_item`,
  no write); the one `WORKER_LIMIT` error above; `--case items-dairy-tick-en --case refusals-binned-item-rename-en`
  then both passed, `SELF-TEST OK`. No `STORE:` line; no `gradedWhenRun` in any report JSON.
- **Cleanup:** name-length checks back (`pg_constraint` count 3); `npx supabase stop`, no `supabase_` container left.

## KB entries

One `kb-writer` hand-off (5 facts):

- `chat-eval-run-store` (updated): "Measuring an older chat version" (`git restore --source`, never `checkout`, with the
  measured hashes; `_shared`; going back); `scripts/chat-eval-commit.mjs` with the `codeHashOf` one-definition gotcha
  and "only committed code, both folders clean"; "items 6 to 9 unbuilt" became items 1–5, 8 and 9 built, 6 and 7
  proposals. Step 3's sources and a `codeHashOf` check added to `verify:`.
- Dropped by the writer: the new case (the case file shows it; "no real run yet" would go stale) and "one side at a
  time until item 7" (the entry already says it).

`npm run kb:check`: 0 errors (2 line-budget warnings on untouched entries).
