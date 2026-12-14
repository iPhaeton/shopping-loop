# Step 2 — implementation log: every file into its folder

Date: 2026-11-06. Spec: [description-step-2.md](description-step-2.md). Branch `refactor/coding-rules`, on
top of `65dc8de` (the owner's commit of step 1). Nothing committed: the 130 renames are staged by `git mv`,
everything else is unstaged.

User requests and answers, verbatim, in order:

1. "Implement step 2"
2. The plan approved as written. Decision 6 below departs from it, after the plan was approved.

## What was done

- [path-map.json](path-map.json): 130 moves, generated from `git ls-files` and the allow-list's Rule 2 and
  Rule 5 baseline entries. 51 components (35 under `src/components`, `icons` included, 9 screens, 6
  providers, `RootNavigator`), 35 modules, 44 suites.
- 677 relative specifiers rewritten from the parsed tree, not by regex: `import`, `export`, `import()`
  types, `require`, `jest.mock`, `jest.requireActual`. 56 of them are a suite's reference to its own
  module, now `./index`. `RootNavigator`'s PNG `require`s and `locales.test.ts`'s `app.json` import are
  among them. Importers outside the map did not change.
- Path text: 1,517 swaps in 104 tracked files, by one regex over the map with `(?<![\w-])` and `(?![\w-])`
  guards, so `src/lib/ago.ts` cannot match inside a longer name.
- [scripts/code-rules.allow.json](../../../scripts/code-rules.allow.json): `file` keys follow the map, all
  51 `layout` entries gone. 890 entries become 839, 888 baseline become 837. `--report`'s other counts did
  not move: `rule1-state` still matches every screen and provider.
- All 22 `src/locales/*/messages.po`: 8,602 `#:` lines each way, nothing else.

The throwaway scripts stayed in the scratchpad. Nothing under `supabase/functions` moved: step 9 does that.

## Decisions: where this departs from the description

1. **`src/lib/supabase.ts` stays a plain file.** The step's wording moves any module reported for Rule 5,
   but its only entries are `SUPABASE_URL` and `SUPABASE_ANON_KEY`, which stay for a real reason, so D10
   gives it nothing to split. The generator takes `reason === 'baseline'` entries only.
2. **Six migrations keep old paths in comments**, as records of what ran. They are not on the Path text
   list. `path-map.json` translates them. Verification 4's `git grep` therefore also hits
   `supabase/migrations/`.
3. **The path pass went wider than the list:** `scripts/`, `supabase/functions` comments,
   `supabase/config.toml` comments (proved comment-only), `ai/kb/CHARTER.md`, `ai/kb/WRITING.md`,
   `ai/ux/source/mock.js`, `ai/docs/sign-in-round-trip.html`. `INDEX.md` and `docs/` held no old path.
4. **The three readers of `src/i18n/locales.ts` were re-pointed now,** not in step 4:
   `scripts/build-email.mjs`, `scripts/translate.mjs`, `scripts/translate/prompts.test.ts`. The step
   defers them, but the move breaks them at once and `i18n:check` runs `build-email.mjs`.
5. **`SCREEN_OR_PROVIDER` in the checker now takes `/index.tsx` only.** The flat form existed for this
   move, and two test assertions named old paths. A flat screen still fails, as `layout`. 55 tests stand.
6. **`last_verified` was bumped on 46 of the 66 rewritten entries, not all 66.** See the next section.

## `last_verified`: the plan was wrong

The plan bumped all 66, reasoning that a passing `verify:` earns the date. The audit then fell from 20
warnings to 10, where the step expected growth. All 20 of the warnings at `65dc8de` were on entries in the
66: each said a linked file had changed since the fact was last read, and the bump discharged them with
nobody reading. `verify:` covers what it greps, and ground-moved exists for the prose it does not.

So those 20 keep their dates, read from `HEAD`, despite WRITING §4's "bump on any entry you revise". A path
swap does not review a fact. The 46 with nothing pending keep today's date.

**Their ground is still unreviewed:** `/librarian deposit 37` picks them up. The audit shows 15 warnings
today and more after the commit: `dirtyFiles` takes `line.slice(3)` from `git status --porcelain`, so a
rename reads as `old -> new`, matches no path, and a renamed file only counts once committed.

**Steps 3–8 rewrite `verify:` lines too, so the same trap applies.** Read each entry's date against its
pending warning before bumping it.

## What a path swap could not fix

A `! grep` on a glob or pattern that stops matching passes for ever, so these were found by reading.

| entry | change |
|---|---|
| `component-suite-earned-by-owned-logic` | `ls src/components/*/*.test.tsx`, count still 1 |
| `theme-tokens-only` | `--exclude=theme.ts` twice becomes `--exclude-dir=theme`. Proven needed: a token used only inside `src/theme/` fails the new form and passes the old one |
| `optimistic-list-writes` | `from '../supabase'` |
| `google-native-signin-library-gaps` | `jest.mock\('[./]+/lib/googleSignIn'`, the idiom `theme-provider-suites-fake-the-clock` already used |
| `supabase-client-module-boundary` | eight fragments. The `ls src/components/*.tsx` loop is now a `find` with `from '(\.\./)+lib/`; `src/screens/*.tsx` a recursive `grep`; `\./(listsApi\|supabase)` is `\.\./`; two mocks take `[./]+`; three imports gain `../`. The `find` and `grep -r` also cover the `.ts` files later steps add |

Also by hand: `src/lib/serverMessages/index.test.ts`'s `ROOT` takes a third `'..'`; `src/lib/*Api.ts` became
`src/lib/*Api/index.ts` in `chat/loop.ts` and `server-messages-recognised-on-the-phone`; and WRITING §5's
example became `! grep -rq 'useNavigation(' src/screens`, since it was teaching the silent pass.

**Not in the plan:** 13 prose lines in five entries quoted `jest.mock('../lib/…')`, the wrong depth for a
suite now in a folder. 11 gained `../`. The other two, in `supabase-client-module-boundary`, said which
module to import from anywhere, so they now name `src/lib/supabase`.

## For the steps ahead

- **Step 3.** Nothing new.
- **Step 4.** `theme-tokens-only`'s `! grep -rq 'fontWeight' src --include='*.tsx'` **goes blind**: every
  style block moves to a `styles.ts`, so it passes with nothing left to read. Add `--include='*.ts'`.
  `recycled-text-input-keeps-letter-spacing` greps `letterSpacing: 0` in the file holding `<TextInput`, which
  fails loudly and needs the styles file instead. The three locale readers are at
  `src/i18n/locales/index.ts`, and step 4's table moves them on to `constants.ts`.
- **Step 5.** `theme-tokens-only`'s `grep -rl 'StyleSheet.create' src --include='*.tsx'` changes when
  `themedStyles` becomes a `.ts` file. It is an exact comparison, so it fails loudly.
- **Step 7.** `screens-take-navigation-props` has two `--include='*.tsx'` negatives, on `useNavigation(` and
  `headerRight`. Once handlers sit in `use<Screen>.ts`, both go blind. Add `--include='*.ts'`.
- **Every step.** After a move, list what a `verify:` reads, as verification 5 below did. `kb:audit`
  names a positive check that fails, never a negative one that stopped looking.

## Problems hit

- `git grep -E` here takes no `\b`: one search came back empty, not clean. A count from the previous
  command gave it away, and it was redone in Node. `grep` in the agent's shell is `ugrep`, which rejected two
  long patterns, so `verify:` commands were tested through `/bin/sh`, as `kb-audit.mjs` runs them.
- The first scan for fragile checks missed `from '\./(listsApi|supabase)'`, because the backslash defeated
  its pattern. Reading that `verify:` in full found it.
- The first browser snapshot was empty: the app holds its children until fonts and the stored theme are in.
  A later one showed the screen, and was not counted until then.

## Verification

1. The gate:
   - `npm run typecheck`: 0.
   - `npx jest --silent`: 76 suites, 1,761 tests, 1,760 pass. One timeout, `src/i18n/pseudo.test.tsx`,
     "leaves no English on the email step", on a cold cache beside other checks. Alone: 5 of 5 pass.
   - `npm run i18n:check`: 0, with Lingui's config and `build-email.mjs` both reading the new folder. Gate
     item 3's two commands print nothing.
   - `npm run kb:audit`: 98 entries, 0 errors, 15 warnings.
   - `npm run rules:check`: 0 to fix, 837 baseline, 839 listed, no `layout` row in `--report`.
   - `npx expo export --platform web`: builds.
2. `git diff -M HEAD --summary`: 130 renames and no create or delete but `path-map.json`. Lowest similarity
   82%.
3. `ai/ux/source/tokens.json`, regenerated before and after: `cmp` identical.
4. Every key of `path-map.json` by `git grep -F`: 0 hits outside `ai/tasks/` (100 files), `ai/suggestions/`
   (18) and `supabase/migrations/` (6).
5. All 446 `src/` paths and globs in every `verify:` exist or match.
6. WRITING §5, on a scratchpad copy: the five entries pass clean, then fail on each of 14 planted breaches,
   among them a future `useAddBar.ts` importing `lib` and a future `useListsScreen.ts` taking a value from
   `listsApi`.
7. Metro on 8081, Playwright at 390×844, local target (`.env` sets none): the sign-in screen renders. The
   first load logged one error, a 400 from local GoTrue on `grant_type=refresh_token`: a stale session in
   the test browser's profile. Reloaded: 0 errors. Two warnings remain, from `RNGoogleSignIn` on web and
   `props.pointerEvents`. Metro stopped.

The test run came after the last code edit. Only KB dates changed after it.

Not run, as the task says: simulator, paid chat, translation.

## KB

- **Changed:** 66 entries (`verify:`, `sources:`, links, prose), of which five `verify:` by hand as above.
  46 dated today, 20 left at their dates. Also `ai/kb/WRITING.md` §5 and `ai/kb/CHARTER.md`.
- **New:** none.
