# Step 4 — implementation log: Rule 5 and `useStyles`, constants and styles

Date: 2026-11-06. Spec: [description-step-4.md](description-step-4.md). Branch `refactor/coding-rules`, on
top of `e8764f7` (the owner's commit of step 3). Nothing committed.

User requests and answers, verbatim, in order:

1. "Implement step 4"
2. To the question on `HILL`: "Keep HILL by hillEdge (Recommended)". Decision 1 is the result.
3. The plan approved as written. Decisions 4–8 below depart from it or add to it, after it was approved.

## What was done

- 185 allow-list entries are gone: 144 constants and 41 style blocks. `AppLocale`'s entry goes too, and
  `HILL`'s `baseline` becomes a reason. 708 entries become 522, 704 baseline become 518. What is left of
  Rule 5 in `src` is `SUPABASE_URL`, `SUPABASE_ANON_KEY` and `HILL`, all with reasons. `rule3-styles` is at 0.
- 91 new files: 49 `constants.ts`, 41 `styles.ts`, and `src/i18n/locales/types.ts`.
- 105 constants gained `export`, all read by another file. One that only its own `constants.ts` reads stays
  private (`ACCENTED`, `BASE`).
- 43 import statements re-pointed in 38 files, counting `AppLocale`'s and the new `constants.ts` themselves.
- The step's tooling table: `scripts/build-email.mjs`, `scripts/translate.mjs`, `scripts/translate/prompts.mjs`,
  `scripts/translate/prompts.test.ts`, `lingui.config.ts`. `export const LOCALES = [` keeps its form.
- `.po`: 40 messages in 22 catalogs, 880 `#:` lines each way, all `serverMessages`. No `messages.ts` changed.
- No checker change. `rules:check` still cannot see import cycles: the owner was offered that after step 3 and
  has not asked for it.

One throwaway script from the parsed tree (`apply-constants.cjs`, in the scratchpad), then every new file read.

## Decisions: where this departs from the description

1. **`HILL` stays in `src/components/Horizon/index.tsx`, on the allow-list. The owner's call.** It is built at
   load by `hillEdge(1)`, a function that reads `HILL_EDGE`. The spec says `UPPER_SNAKE` moves whatever its
   value, with one exception, but:
   - in `constants.ts` it would import `index`: an import cycle;
   - `hillEdge` in a `helpers.ts` cycles too, `helpers` and `constants` each importing the other;
   - `hillEdge` in `constants.ts` puts a function in a constants file, which Rule 5 says is not a constant.

   The same shape as `TargetName`. `hillEdge` stays too, and `Hillside` still imports it from `'../Horizon'`.
   So `--report` shows 3 for Rule 5 in `src`, not the 0 of verification 2. `HorizonFooter`'s `HILL` is a
   different constant, an array, and moved.
2. **`src/lib/listCache`'s one 48-line comment was split at a paragraph break.** It was both file header and
   `VERSION`'s history. The header stays in `index.ts`, the history moved with `VERSION`. One rewording:
   "the `v` check below" became "the `v` check in `readCachedLists`", since "below" would be false.
3. **`src/lib/outbox`'s comment above `VERSION` stayed.** It is the file's header and says nothing of the version.
4. **The comment on `ThemeContext`'s font imports moved with them,** to the top of `constants.ts`. Not in the plan:
   it hung on the first import, not on `FONT_FILES`, and the script left it behind.
5. **`src/state/arrange/index.test.ts` reads `DEFAULT_ITEM_SORT` directly, not off `fallback`.** Not in the plan:
   no parser scan sees `fallback.DEFAULT_ITEM_SORT`, a property of a module reloaded with `require('./index')`.
   `tsc` found it. Four lines. It is plain data the suite already imported; what the tests exercise on `fallback`
   is `fold` and the collator.
6. **Three suites' mocks changed, no assertion.** A constant leaving a mocked module arrives real.
   `BlockedPeopleScreen` and `NotificationsScreen` set a page size of 3 to test paging against a real 100, so
   those two now mock `lib/notificationsApi/constants` with the same values. `catalogs.test.tsx`'s two lines
   equalled the real values, so they went.
7. **`server-messages-recognised-on-the-phone`'s import clause became two.** Not in the plan. `listsApi` imports
   the function and the constant from two paths now, so one `grep` became two for the same fact.
8. **The browser comparison is not byte for byte, as the plan said.** See Problems and verification 5.

## For the steps ahead

- **Step 5.**
  - `themedStyles` moves: all 41 `styles.ts` import it from `'../../state/ThemeContext'`.
  - `theme-tokens-only`'s `StyleSheet.create` clause is now `--include='*.tsx' --include='styles.ts'`. The step's
    "`--include='*.tsx'` must become `*.ts`" still stands, and supersedes this.
  - **`styles.ts` and `constants.ts` now split with their components.** A child that takes a block also takes
    the constants only it reads. `CelestialGraphic` reads `CEL_*` and `SUN_*`, `useFillStyles` goes with `SkyFill`.
  - `HILL` and `hillEdge` stay in `Horizon/index.tsx`, whatever else leaves it.
- **Step 9.** `supabase/functions` can hold the same shape as `HILL`: a constant a function builds. `rule5` lists
  56 there. Decide each one before moving it, and raise it if it needs a new exception.
- **Every step.**
  - **A cycle can hide behind a clean `rules:check`.** Run `cycles.cjs`, or its like, with suites included.
  - `git grep` reads tracked files only: `--untracked` sees the new ones.
  - **Compare screens by `#root`'s HTML, not by PNG.** See verification 5. Run a control first.
  - A `sed` or a `for` over `$f` is not seen by a scan of `grep` clauses, and a `--include='*.tsx'` goes blind the
    moment code moves to a `.ts`. Read those by hand.
  - Module-header trap: a comment touching a first statement can be the file's, or half the file's.

## Problems hit

- **Screenshots of unchanged code differ.** The first control run: 3 of 6 PNGs differed between two passes on
  the same tree, by up to 2,468 pixels and 12 of 255 levels, along soft edges. Byte comparison, as planned, would
  have raised false alarms. `#root`'s HTML did not move at all, so that became the exact test.
- **`list-night` went outside the noise the control measured:** 877 pixels, step 35, in one pass after the change.
  Almost all of it was step 1 along the moon's glow, plus four single pixels on the checkbox rings. A second pass
  matched the `before` PNG exactly. Not explained away on sight: see the table in verification 5.
- **A matching hash could have meant a stale bundle.** Checked twice: the served bundle holds the new modules, and
  a planted change moved the hash.
- `browser_run_code_unsafe` allows no `import`, so the HTML was kept as a SHA-256 taken in the page. A difference
  would have had no text to diff. None arose.
- A full run had six timeouts in six suites, `BlockedPeopleScreen` among them, whose mock this step changed. All
  six passed alone, 247 tests, so noise by the gate's rule. The final run is in verification 1.
- zsh does not split `set -- $pair`. `ugrep` refuses `.{0,110}`. Neither touched the work.
- My cleanup check for the planted edits printed 1: its `.` matched `right: spacing.lg + 16 + spacing.md`, a real
  line also at `HEAD`.
- `coding-rules` reached 121 lines against its budget of 120, and was trimmed.
- The local database had no users. Rows this step left there: `maya3@example.com`, named Maya, with the lists
  Groceries and Hardware, and three items in Groceries, one ticked.
- `backlog/chat-refactoring.md` changed during this step: the owner's edit, not this work. Left alone.

## Verification

1. The gate, on the final tree:
   - `npm run typecheck`: 0.
   - `npx jest --silent`: 76 suites, 1,761 tests, none lost. 1,759 pass. Two timed out, in `SetNameScreen` and
     `ListDetailScreen`. Both suites pass alone, 89 tests, and so does each named test: noise by the gate's rule.
     This run came after the last code edit, with the planted edits of verification 5 restored and `cmp` clean.
   - `npm run i18n:check`: 0. Both of the gate's `git diff` commands print nothing.
   - `npm run kb:audit`: 98 entries, 0 errors, 49 warnings. `npm run kb:check`: 0 errors, 0 warnings.
   - `npm run rules:check`: 0 to fix, 518 baseline, 522 listed.
   - `npx expo export --platform web`: builds.
2. `--report`: no `rule3-styles` row, `rule5` at 3 in `src`, all with reasons, 56 in `supabase`. `rule2-type` at 1
   in `src`, `TargetName`.
3. `git grep --untracked -nE "from '\./(index|use)" -- 'src/*/constants.ts' 'src/*/types.ts' 'src/*/styles.ts'`
   prints nothing. Wider than the step's, which omits `styles.ts`.
4. `scripts/build-email.mjs --check`, inside `i18n:check`, and `npx jest scripts/translate` pass: the text readers
   find `LOCALES`.
5. **Browser, 390×844, Day and Night: Lists, Groceries, Account. One script, four passes: two on `HEAD`, two after.**
   - **`#root`'s HTML: SHA-256 identical on all 6 screens, in all 4 passes.** It holds every atomic style class, so it
     sees style values, and Day differs from Night.
   - **It reacts.** With the refactor in place, on Lists at Night: baseline `e234c04a`. `paddingLeft` +1 in
     `ListRow/styles.ts` gave `7687bc1d`. `SUN_FROM_RIGHT` 76 in `Horizon/constants.ts` gave `ba6536a3`. Restored,
     `cmp` clean, `e234c04a` again.
   - The served bundle holds `src/lib/listCache/constants.ts` and the like, so `after` was the new code.
   - **Every screen's `after` matches a `before` PNG byte for byte, in at least one pass:**

     | screen | `before` a/b | a/`after` | a/`after`-b | b/`after` | b/`after`-b |
     |---|---|---|---|---|---|
     | `account-day` | 2,468 px | same | 2,468 px | 2,468 px | same |
     | `lists-day` | 610 px | 610 px | 610 px | same | same |
     | `list-day` | same | same | same | same | same |
     | `account-night` | 44 px | same | same | 44 px | 44 px |
     | `lists-night` | same | same | same | same | same |
     | `list-night` | same | 877 px | same | 877 px | same |

   - No console error.
6. **Moved code is unchanged.** Every module-level declaration at `HEAD` against the tree, keyed by folder and name:
   439 and 439, all text-identical, 185 in a new file. None gone, new or changed.
7. Comments: all 2,030 at `HEAD` against the tree, whitespace aside. Lost 1, gained 2: decision 2's split. It cannot
   see a comment in the wrong file, so all 49 `constants.ts` and the head of all 41 `styles.ts` were read.
8. Import cycles, the graph under `src/` and `App.tsx`, `import type` and suites counted: 317 files, 0 groups, as at
   `HEAD`. Every `constants.ts` imports only types, other `constants`, `src/theme`, Lingui's macro and font files.
   Every `styles.ts` imports only `themedStyles`, `src/theme` and `./constants`.
9. `npx tsc --noEmit --noUnusedLocals`: no finding.
10. `node ai/ux/source/tokens.mjs` runs, and `tokens.json` is unchanged. Node loads `src/theme/index.ts` and
    `src/state/bands/index.ts` directly, and neither changed.
11. WRITING §5, on a scratchpad copy: 16 entries pass clean, fail on each of 25 planted breaches, and pass again once
    restored. The breaches include all four clauses of the KB section below.
12. No suite lost a line beyond imports, mock entries, one path and decision 5's four lines. The test count holds.

Not run, as the task says: simulator, paid chat, translation.

## KB

- **Changed `verify:`, re-pointed at the file the text moved to:** 22 clauses in 14 entries. 20 read only moved
  lines, and a scan of `grep` clauses named them before the move. The other two are the loop and decision 7.

  | entry | text | now in |
  |---|---|---|
  | `absolute-decoration-needs-pointer-events-on-its-wrapper` | `position: 'absolute'` | `ListsScreen/styles.ts` |
  | `auto-theme-follows-the-time-zone` | `DEFAULT: ThemePreference = 'auto'` | `themePreference/constants.ts` |
  | `flatlist-footer-absent-when-list-is-empty` | `minHeight: SKY_HEIGHT` | `ListsScreen/styles.ts` |
  | `list-cache-holds-acknowledged-rows` | both `const VERSION` | `listCache/`, `outbox/constants.ts` |
  | `list-headers-are-pinned-and-opaque` | `^  header: {`, twice | `ListDetailScreen/`, `SharingScreen/styles.ts` |
  | `max-rows-is-a-silent-ceiling` | `MAX_ROWS`, `PAGE_SIZE`, `LIST_PAGE_SIZE`, 5 clauses | `listsApi/constants.ts` |
  | `queries-go-through-a11y-labels` | `textTransform: 'capitalize'` | `SharingScreen/styles.ts` |
  | `read-rooted-at-list-members` | the `MEMBERSHIP_COLUMNS` text | `listsApi/constants.ts` |
  | `realtime-is-a-nudge-to-a-per-user-inbox` | `const NUDGE_DEBOUNCE_MS = 300;` | `NotificationsContext/constants.ts` |
  | `recycled-text-input-keeps-letter-spacing` | `letterSpacing: [1-9]`, and the loop's `letterSpacing: 0` | `SignInScreen/styles.ts`; `"$(dirname "$f")/styles.ts"` |
  | `server-messages-recognised-on-the-phone` | `SESSION_REVOKED_MESSAGE`, and decision 7 | `serverMessages/constants.ts` |
  | `supabase-target-picked-at-runtime` | `PRODUCTION_URL = …` | `supabaseTarget/constants.ts` |
  | `sync-banner-mount-is-unconditional` | `SHOW_AFTER_MS = 400` | `SyncBanner/constants.ts` |
  | `trigram-index-needs-three-characters` | `const MIN_QUERY_LENGTH = 3;` | `UserAutocomplete/constants.ts` |

- **Four clauses widened: they would have kept passing while checking less, so `kb:audit` could not name them.**

  | entry | clause | change |
  |---|---|---|
  | `theme-tokens-only` | `fontWeight` | adds `--include='styles.ts'` |
  | `theme-tokens-only` | `StyleSheet.create` | the same |
  | `supabase-client-module-boundary` | `limits` and `serverMessages` import neither `listsApi` nor `supabase` | adds both `constants.ts` |
  | `supabase-client-module-boundary` | a screen reads no value from `lib/listsApi` | also matches `lib/listsApi/constants` |

  19 other negated clauses name a folder that gained a file. All read code or JSX that stayed. The `ConfirmCard`,
  `ChatButton` and `ConsentSheet` "no `lib/`" clauses are also covered by `supabase-client-module-boundary`'s `find`
  over `src/components`, new files included.
- **Changed prose:** `coding-rules` (what is derived from something staying in `index` stays too; `sources:` gains
  this log), `max-rows-is-a-silent-ceiling`, `session-revoked-write-redirects`, `supabase-client-module-boundary`,
  `theme-tokens-only`. Outside the KB: the path in `supabase/functions/chat/tools/outcome.ts`'s comment.
- **Dates:** no entry changed date. Of the 18 entries changed, 11 say today already. Seven are older, and their linked files were committed
  after those dates by steps 2 and 3, so each has a pending ground-moved warning and keeps its date, as step 2's log
  says: `auto-theme-follows-the-time-zone`, `list-headers-are-pinned-and-opaque`, `sync-banner-mount-is-unconditional`,
  `queries-go-through-a11y-labels`, `supabase-target-picked-at-runtime`, `supabase-client-module-boundary`,
  `session-revoked-write-redirects`.
- **New:** none.
