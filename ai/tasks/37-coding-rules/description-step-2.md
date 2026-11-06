# Step 2 — Move every file into its folder

The rules, decisions (D1–D14), Layout and the gate are in
[description-step-1.md](description-step-1.md). Read that first. **It needs step 1.**

This step moves files and changes nothing else. No declaration leaves its file, so every later step
is a split inside a folder that already exists, and `git log --follow` keeps working because every
file is a clean rename.

## What moves

- Every `.tsx` in `src/components/` and `src/screens/`: `X.tsx` becomes `X/index.tsx`.
- `src/state/{Chat,Lists,Notifications,Session,Sort,Theme}Context.tsx` the same way.
- `src/navigation/RootNavigator.tsx` the same way.
- `src/components/icons.tsx` to `src/components/icons/index.tsx`. Step 5 splits it.
- Each non-component module `rules:check` reports for Rule 2 or Rule 5 (D10): `listsApi.ts` becomes
  `listsApi/index.ts`, `theme.ts` becomes `theme/index.ts`.
- Each suite goes with its module: `X.test.tsx` becomes `X/index.test.tsx`.

**Stays where it is:** `App.tsx`, `index.ts`, `src/state/types.ts`, `src/navigation/types.ts`,
`src/lib/zoneCoords.ts` (generated, and `scripts/build-zone-coords.mjs:27` writes that path), and
every module with nothing to split.

## How

Generate the move list with a script, not by hand. Save it as
`ai/tasks/37-coding-rules/path-map.json`, `{ "<old>": "<new>" }`: it drives the rewrites below, it
updates the allow-list's `file` keys, and it lets anyone reading an old log find today's path.

Then `git mv` and fix relative imports inside the moved files. Importers need no change (see Layout).
Inside moved suites, `jest.mock('./supabase')` becomes `jest.mock('../supabase')`, and so on.

## Tooling that names paths

Directory resolution does not help anything outside Metro, tsc and Jest. Each of these needs a look:

| where | why |
|---|---|
| `ai/ux/source/tokens.mjs:6-7` | imports `src/theme.ts` and `src/state/bands.ts` by explicit path under Node, which resolves no directory index. Point it at `src/theme/index.ts` and `src/state/bands/index.ts`, and run it. `bands.ts`'s only import is `import type`, which Node erases; keep it that way |
| `scripts/translate/po.test.ts:30` | expects the origin `src/i18n/spokenList.ts`. It passes while `spokenList.ts` stays a plain file |
| `lingui.config.ts:4` | imports `./src/i18n/locales`. `npm run i18n:check` proves it still loads |

Step 4 changes `src/i18n/locales` further, and that step lists the scripts that read it as text.

## Path text

Rewrite every old path from `path-map.json` in: `ai/kb/entries/*`, `ai/kb/INDEX.md`, `README.md`,
`CLAUDE.md` (the `npx jest` example), `docs/`, `ai/docs/`, `ai/ux/source/` (comments),
`.claude/agents/librarian.md` (an example), `.env.example`, `.gitignore`, `.easignore`, and comments
in the code. This covers `verify:` lines, `sources:` entries that name code files, and relative
markdown links.

**Never rewrite** `ai/tasks/**` (the charter's rule 2) or `ai/suggestions/**`.

Check by hand the `verify:` commands that a path swap cannot fix:

- `component-suite-earned-by-owned-logic` asserts `ls src/components/*.test.tsx` counts 1. Its fact is
  that `UserAutocomplete` is the only component with a suite: re-point the glob, keep the count.
- `theme-tokens-only`'s `grep -rl 'StyleSheet.create' src --include='*.tsx'` compares against an exact
  path, which is now `src/state/ThemeContext/index.tsx`.

## Files

Every file on the map, plus the lists above. New: `ai/tasks/37-coding-rules/path-map.json`.

## Verification

1. The gate. Item 3 is the first real test: every `#:` origin in all 22 catalogs changes, so run
   `i18n:extract` and expect only `#:` lines in the diff.
2. `git diff -M --stat --summary` shows the moves as renames. Any moved file without a rename line
   took a content change bigger than its imports: reduce it.
3. `node ai/ux/source/tokens.mjs` runs, and `ai/ux/source/tokens.json` (git-ignored, so copy it first)
   comes out byte-identical.
4. Each old path in `path-map.json` is gone from every file on the Path text list:
   `git grep -F '<old path>'` hits only `ai/tasks/` and `ai/suggestions/`.
5. Start the web app and load the sign-in screen, as a smoke test of Metro's dev server. Read `.env`'s
   `EXPO_PUBLIC_SUPABASE_TARGET` first, and run against local.
