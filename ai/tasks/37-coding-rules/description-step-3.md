# Step 3 — Rule 2: types

The rules, decisions (D1–D14), Layout and the gate are in
[description-step-1.md](description-step-1.md). Read that first. **It needs step 2.**

Every type declaration and every component's props move to the folder's `types.ts`. All of it erases
at compile time, so this is the safest step: `npm run typecheck` is nearly the whole proof.

Scope: 112 declarations in 41 files, plus 42 components with inline props. `supabase/functions` is
step 9.

## How

- Read the work list from `npm run rules:check` with the Rule 2 baseline entries removed.
- Inline props become `Props` in `types.ts`, the name `AddBar`, `ItemRow`, `RolePicker`,
  `SegmentedPicker`, `TextField` and `UserAutocomplete` already use. `ListRow`'s are the model:
  comments such as "This row's position among the *visible* rows" are the rationale, and they move
  with the field.
- Import with `import type`, from `…/types` directly (D7). A consumer that today imports a type from
  `index` changes: `import { MAX_ROWS, resultFor, type Result } from './listsApi'` splits in two.
- A type derived from a value imports that value as a type:
  `import type { LOCALES } from '…'; export type AppLocale = (typeof LOCALES)[number];`. That keeps
  `types.ts` free of runtime imports.
- A type guard stays a function where it is: `isAppLocale(tag): tag is AppLocale` is code.
- Shared domain types stay in `src/state/types.ts` and `src/navigation/types.ts`. Each `Result`
  (`listsApi`, `SessionContext`, `appleSignIn`, `googleSignIn`) stays separate (D14).
- A type used across folders is exported from its owner's `types.ts` and imported from there.
- `src/components/icons/index.tsx`'s `IconProps` goes to `src/components/icons/types.ts`.

## KB

`theme-tokens-only`'s `verify:` reads `/^export type Palette = {/` out of the theme file, so it moves
to `src/theme/types.ts`. Grep `ai/kb/entries/` for each moved type's name in a `verify:` line, and
re-point what fails.

## Files

Every folder with a type, each gaining a `types.ts`.

## Verification

1. The gate. No `.po` diff is expected: no message moved.
2. `npm run rules:check` reports 0 for Rule 2 under `src/` and `App.tsx`, and the allow-list holds no
   baseline Rule 2 entry outside `supabase/functions`.
3. `npx expo export --platform web` from before and after this step gives byte-identical output, which
   `diff -r` confirms. Two exports of one tree were identical at `301db77`, and types erase, so any
   difference is a value that moved by accident.
