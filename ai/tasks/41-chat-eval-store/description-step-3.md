# Task 41, step 3: the binned-item case, and measuring an older chat version

Requested 2026-11-15 in conversation: "Implement points 8 and 9" of
[ai/suggestions/chat-eval-comparable-runs.md](../../suggestions/chat-eval-comparable-runs.md). Items 6 and 7 stay
unbuilt. Builds on [step 1](description-step-1.md) (the chat version, `codeHash`) and [step 2](description-step-2.md).
The approved plan is restated here.

## 1. Item 8: `refusals-binned-item-rename-en` (`scripts/chat-eval/cases.json`)

The item twin of `refusals-binned-rename-en`, right after it, so the two read side by side (issue 1 of
`docs/chat-known-issues.md`: a list in the bin reported as missing; `list_items` has the same live/bin split, and no
case measured items).

- `setup`: A bins eggs on Groceries (`set_item_deleted`, as in `items-restore-en`). Not in `SEED`: that would change
  `fixtureHash`, so every earlier run's version.
- `turns`: "on Groceries, rename eggs to free-range eggs" (`items-rename-en`'s words). `tags`: `["refusals"]`.
- `expect`: `{ noWrites: true, say: [[{ stem: "bin" }]] }`, as the list case.
- `fake`: `list_lists` Groceries, `list_items` `bin: true`, `rename_item` on eggs (the RPC updates only
  `deleted_at is null` rows and returns `target_deleted`), then "eggs is in the bin on Groceries, so it can't be
  renamed. Restore it first." The self-test thus also shows the attempted rename writes nothing.
- "Measure first" is a paid run, the owner's: both binned cases, `--repeat 20 --label before-issue-1-fix`, before any
  fix of issue 1. The docs give the command; no agent runs it.

## 2. Item 9: the commit behind a code hash

- `store.mjs`: `codeHashOf(entries)` over `{ path, content }` (repository-relative POSIX paths, hashed in path order,
  as `codeHash` did); `codeHash(root, files)` wraps it. `CHAT_DIRS` exported; `isChatSource(file)` (`.ts`, not
  `.test.ts`), used by `chatFiles`. One definition, so the finder can't drift from the runner.
- `scripts/chat-eval/history.mjs`, read-only git: `commitsWithCode(root, code)` lists every commit
  (`git rev-list --exclude=refs/stash --all`), reads each one's `supabase/functions/chat` and `_shared` tree ids in one
  `git cat-file --batch-check`, hashes each distinct pair once (`git ls-tree -r` filtered by `isChatSource`, contents
  by one `git cat-file --batch`), and returns the matches newest first with sha, date and subject.
- `scripts/chat-eval-commit.mjs <code hash>`: the matches (at most 10, with the count); for the newest, whether
  `supabase/migrations` changed since (`git diff --stat <commit> -- supabase/migrations`); the steps with that commit
  filled in; with no match, that the code was never committed or the commit isn't in this clone. With no argument: the
  hash of the files on disk and the commits that match it.

## 3. Item 9: `docs/chat-eval.md`, "Measuring an older version of the chat"

After Reports; section 2's "Naming a side" links it. Steps: a clean `supabase/functions` (`git status`); find the
commit; `git restore --source=<commit> -- supabase/functions/chat supabase/functions/_shared` and restart the edge
runtime; check the hash on disk with the command; run with `--label`; `git restore -- …` the same folders and restart.
`git restore`, not the suggestion's `git checkout <commit> --`: restore's default no-overlay mode removes the files
added since, and leaves the index alone; checkout keeps them, so the hash would never match. `_shared` because the hash
covers it. Also: what stays current (cases, grader, test rows, config, database); the migrations caveat; the
`repeatedHandle` caveat before `d081fb4`; one case file at a time; run the older side first, since the report shows the
newest version only, and copy the day's report aside after it until a comparison report (item 7) exists.

The intro's functional count goes to 48.

## 4. Records

`docs/chat-known-issues.md` issue 1 (the case, no paid run yet, the "before" command); the suggestion's Status line;
one `kb-writer` hand-off; memory; this step's log.

## Not in scope

Items 6 and 7; any paid run, item 8's "before" included; committing unless asked. Unchanged: the runner, `grade.mjs`,
`report.mjs`, the fixture, the archived sets, the chat function.

## Verification

Unit tests (`codeHashOf` equals `codeHash`; `history.test.ts` on a temporary git repo: two commits each found by its
hash, a commit before the folders skipped, an uncommitted edit finds nothing, a `.test.ts`/`.md` change doesn't split
commits); `npm test`, `npm run typecheck`, `npm run rules:check`, `npm run kb:check`; the command on the real
repository (no argument gives `f329efb2c05c7c2f` and HEAD; `d081fb4`'s hash finds `d081fb4`); the documented steps in a
scratchpad clone; the free self-test of the main set (functional 48/48).
