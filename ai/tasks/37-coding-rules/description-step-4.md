# Step 4 — Rule 5 and `useStyles`: constants and styles

The rules, decisions (D1–D14), Layout and the gate are in
[description-step-1.md](description-step-1.md). Read that first. **It needs step 3.**

Module-level constants move to the folder's `constants.ts`, and each `useStyles` block to its
`styles.ts`. Scope: 147 `UPPER_SNAKE` constants, other pure literal data, and 41 style blocks.
`supabase/functions` is step 9.

## Constants

- The comment above a constant moves with it. Many are the only record of a value's source
  ("Measured off the Notifications mockups").
- Same-named constants stay per folder (D14). The folder layout is what makes that free: `CEL_Y`,
  `BIRDS`, `HILL`, `TRACED_W`, `RIM_H`, `SUN_R`, `MOON_R`, `HEADER_GAP`, `VERSION`, `KEY`, `DAY_MS`,
  `NONE`, `SORT_KEYS` and `PURGE_DAYS` are in two or more files today.
- `UPPER_SNAKE` moves whatever its value, with the one exception Rule 5 names, including a table of
  functions that return text (`serverMessages`' tables). It stays a table of functions: `t` calls
  run at render as before, and Lingui extracts from `constants.ts` like any other file under `src/`.
- A constant moving out of a mocked module now comes through real: `jest.mock('../lib/listsApi')`
  no longer touches `PAGE_SIZE`. Read any suite that fails for this reason before changing it.
- `src/theme/index.ts` holds only constants once step 3 has run, so it is its own constants file
  (D10). Its exports stay.

## Tooling that reads source as text

`src/i18n/locales` holds functions (`isAppLocale`, `pickLocale`), so `LOCALES` moves to
`src/i18n/locales/constants.ts`. These then change in the same commit:

| where | what |
|---|---|
| `scripts/build-email.mjs:49` | reads the file as text. Re-point it |
| `scripts/translate.mjs:123` | the same |
| `scripts/translate/prompts.test.ts:20` | the same |
| `scripts/translate/prompts.mjs:9-14` | its regex needs `export const LOCALES = [ … ] as const;` word for word, so that line keeps its exact form. Update the comment and the error text |
| `scripts/translate/prompts.test.ts:4`, `lingui.config.ts:4` | import `LOCALES` and `PSEUDO_LOCALE` by value. Re-point them |

## Styles

- `const useStyles = themedStyles(…)` moves to `styles.ts` with its comments, exported. `Sky`'s
  `useFillStyles` goes the same way. The call site is unchanged: `const styles = useStyles();`, first
  in the component ([theme-tokens-only](../../kb/entries/theme-tokens-only.md)).
- A style that reads a constant imports it from `./constants`.
- `themedStyles` stays exported from `src/state/ThemeContext` for now. Step 5 moves it.

## KB

This step breaks the most exact-text `verify:` commands, because they grep style blocks and constants
in a named file. Examples: `grep -A1 '^  header: {' src/screens/ListDetailScreen…` (now `styles.ts`),
`grep -q "DEFAULT: ThemePreference = 'auto'"`, `grep -q 'export const SUPABASE_URL'`,
`grep -q 'const minutes = 5;'`. Of those, `SUPABASE_URL` stays (Rule 5 names it) and `minutes` stays
because it is local to a function. Move only what the rule moves, then let `kb:audit` name what
failed.

## Files

Every folder with a constant or a style block. `src/i18n/locales/constants.ts` and the table above.

## Verification

1. The gate. Item 3 expects `#:` changes only for messages in moved constant tables.
2. `npm run rules:check` reports 0 for Rule 5 and for `themedStyles` under `src/` and `App.tsx`.
3. Nothing in a `constants.ts` or `types.ts` imports from `index` or a hook:
   `git grep -nE "from '\./(index|use)" -- 'src/*/constants.ts' 'src/*/types.ts'` prints nothing.
4. `npm run i18n:check` also runs `scripts/build-email.mjs --check`, which proves the text readers
   found `LOCALES`. `npx jest scripts/translate` proves the rest.
5. In the browser at 390×844, in Day and Night, compare Lists, one list, and Account against shots
   taken before this step. Styles built per palette are what moved, so both themes matter. This is a
   spot check of three screens, not the full tour.
