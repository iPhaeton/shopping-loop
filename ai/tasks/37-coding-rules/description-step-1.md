# Task 37 — Coding rules. Step 1 — The rules and their checker

User request (2026-11-06), verbatim:

> I want to introduce some coding rules described here backlog/refactoring.txt. The existing code
> should be refactored accordingly. Define the task to do that.

`backlog/refactoring.txt`, verbatim:

> 1. No embedded functions or components.
> Embedded functions shoould be avoided and are allowed only if they are necessary for some reason.
> 2. Split types from code. The types should be defined in separate files.
> 3. Split hooks from components.
> In the UI, the custom hooks should be defined in separate files and be imported to the components.
> 4. Split components into files.
> In the UI, in general, only one component should be defined in a single file.
> More than one component in a file are allowed only if necessary.
> 5. Constants should be defined in separate files.

This file holds the rules, decisions, gate and step list for the **whole task**. Steps 2–9 add only
what is particular to them. Read this file first, whichever step you are on.

**The task ends with** every rule holding across its scope, proven by `npm run rules:check`, and the
app behaving exactly as it did. This is a refactor: no user-visible change, no message or translator
comment changed, no migration, no new dependency in the app, no native change (so no dev-client
rebuild), no deployment. A change that needs any of these is out of scope: stop and ask.

## Decisions — settled

D1–D4 are the owner's answers (2026-11-06). D5–D14 follow from them or from the rules' wording.

| # | decision |
|---|---|
| D1 | **Rule 1 reaches handlers.** Helpers that need no live state go to module level, long JSX blocks become components, and each screen's stateful handlers move into a per-screen hook in its own file. The handlers stay nested inside that hook: they are relocated, not removed. The owner chose this over keeping handlers in the component, knowing it is the largest and riskiest reading. |
| D2 | **One folder per component**: `index.tsx`, `types.ts`, `constants.ts`, `styles.ts` (see Layout). Chosen over sibling files and over one shared file per folder. |
| D3 | **`useStyles` blocks move out.** `const useStyles = themedStyles(…)` returns a hook, so Rule 3 covers it. The owner's wording was `<Name>.styles.ts`; under D2 that file is `<Name>/styles.ts`. |
| D4 | **Chat is refactored now, with everything else.** Work starts from `feat/ai-chat-dual`, on a new branch `refactor/coding-rules`. See Chat. |
| D5 | **Rules 1, 2, 5 cover `src/`, `App.tsx` and `supabase/functions/`. Rules 3, 4 cover `src/` and `App.tsx`**, because only they open "In the UI". Exempt everywhere: `*.test.*`, `jest.setup.ts`, `scripts/`, `.maestro/`, `ai/`, `src/locales/**`, `supabase/templates/`, and config at the root. |
| D6 | **Private types and constants move too.** Rules 2 and 5 have no exception clause, unlike Rules 1 and 4. A type or constant used by one file still leaves that file. |
| D7 | **`index` re-exports nothing.** Consumers import `…/types` and `…/constants` directly, with `import type` for types. The one barrel is `src/components/icons/index.ts`. A re-export would put constants back on a module tests `jest.mock`. |
| D8 | **Lift, never rewrite.** Code moves with its statements in the same order and its comments attached. No `useCallback` or `useMemo` added or removed, no dependency array changed, no renames beyond what a rule needs, nothing "improved" on the way past. A diff should read as moved lines. |
| D9 | **Providers count as components** for D1. The owner's option named screens; `ChatProvider`, `SessionProvider` and `ListsProvider` hold 20 named functions and 21 `useCallback`s, so leaving them would leave most of Rule 1 unapplied. They get step 8 to themselves because they carry the highest risk. |
| D10 | **A non-component module gets a folder only when it has something to split**: `src/lib/listsApi/{index,types,constants}.ts`. One with nothing to split stays a plain file. A file holding only constants is a constants file, and one holding only types is a types file: `src/state/types.ts`, `src/navigation/types.ts`, `src/lib/zoneCoords.ts` (generated) stay. |
| D11 | **Icons are the one family.** Rule 4 splits `src/components/icons.tsx`, but 17 folders of one 10-line file each would hold nothing else, so each icon is `src/components/icons/<Name>.tsx`, with `types.ts` and a barrel `index.ts`, and `from './icons'` keeps working. |
| D12 | **A checker, not ESLint.** The project has no ESLint. `typescript` is already a dev dependency, so `scripts/code-rules.mjs` parses with the compiler API and adds nothing to install. Without it "the refactor is done" cannot be measured and the rules decay. |
| D13 | **The rules live in one place**: KB entry `coding-rules`, type `convention`, with `verify: npm run rules:check`. `ai/kb/INDEX.md` is at both budgets (25 lines, 1,800 words), so by WRITING §6 the entry has `indexed: false` and a `related:` link from `screens-take-navigation-props`. `CLAUDE.md` gets one sentence pointing at it and the command, never the rules themselves. |
| D14 | **No merging.** Same-named constants stay per folder, whatever their values (`CEL_Y` is in three files, `Result` is declared four times). The one exception is `Separator`, byte-identical in two screens, which step 5 must extract anyway. |

## Layout

```
src/components/AddBar/
  index.tsx         the component, and the only one in the file
  types.ts          Props and any other type
  constants.ts
  styles.ts         const useStyles = themedStyles(…)
  useAddBar.ts      its hook, when it has one
  index.test.tsx    its suite, when it has one
```

- Every component gets a folder, under `src/components/`, `src/screens/` or `src/state/` (providers,
  `src/state/ChatContext/index.tsx`), plus `src/navigation/RootNavigator/`. `App.tsx` stays at the
  root: `index.ts` registers it.
- **Importers do not change**: `'./AddBar'` and `'../components/AddBar'` resolve the folder's
  `index` under Metro, tsc and Jest. A moved file's own relative imports gain a `../`.
- A sub-component used by one parent lives in that parent's folder
  (`src/screens/NotificationsScreen/NotificationCard/index.tsx`). One used by two or more lives in
  `src/components/<Name>/`.
- A hoisted helper stays at module level in the file that uses it, or goes in the folder's
  `helpers.ts` when two files there need it.
- `types.ts` and `constants.ts` import nothing but other types and constants, so a constant can
  never read as `undefined` through an import cycle.
- A second suite keeps its suffix: `src/lib/ago.pl.test.ts` becomes `src/lib/ago/pl.test.ts`.

## The rules as enforced

**Rule 1 — embedded functions.** A function nested in another function is allowed only as:

| | allowed | example |
|---|---|---|
| A1 | a function inside a custom hook or factory that closes over its state, refs or other hook results | `saveName` in `useAccountScreen`; `dispatch` in `createSseParser` |
| A2 | a callback passed straight to a React hook, or a state updater | `useEffect(() => …)`, `useMemo(() => …)`, `setX((prev) => …)` |
| A3 | an unnamed lambda at its call site, in a collection or promise method, a timer or a subscription; or a JSX prop lambda whose body is one expression | `.filter((x) => …)`, `onPress={() => onOpen(list.id)}` |
| A4 | a render lambda (`.map`, `renderItem`) of at most 10 lines | `renderItem={({ item }) => <ItemRow … />}` |
| A5 | anything else with a real reason, recorded in the allow-list | |

Everything else breaks the rule. In particular, a component body holds **no named function at all**,
including `const x = useCallback(…)`. A render block over 10 lines becomes a component. A multi-statement
JSX prop lambda becomes a named handler in the hook.

**A screen's or provider's `index.tsx` calls no `useState`, `useRef`, `useEffect`, `useLayoutEffect`,
`useCallback`, `useMemo` or `useReducer`.** A screen's body is `useStyles()`, `useTheme()`,
`useLingui()`, `useSafeAreaInsets()`, its own `use<Screen>(…)` call, and JSX. Other components keep
simple local state; they need a hook only when they would otherwise hold a named function
(`AddBar` gets `useAddBar`).

**Rule 2 — types.** Every `type`, `interface` and `enum` declaration, and every component's props,
live in a `types.ts`. Inline props become `Props`, the name six components already use. Doc comments
travel with their fields. An inline annotation on a non-component function stays: it is an
annotation, not a definition.

**Rule 3 — hooks.** No `.tsx` file defines a hook. `themedStyles(…)` is called only in a `styles.ts`.

**Rule 4 — components.** One component per file, except where the allow-list says why.

**Rule 5 — constants.** Any module-level `const` with an `UPPER_SNAKE` name, and any other
module-level `const` holding pure literal data (`initialState`, `NO_LIST_CURSORS`), lives in a
`constants.ts`. Not constants: functions (`fold`, `compareText`) and runtime instances (`supabase`,
`Stack`, `navigationRef`, contexts, `queue`, `cache`). A value derived purely from other constants is
a constant (`CHAT_CODES`, `SUPPORTED`). One computed from the environment at import is not:
`SUPABASE_URL` and `SUPABASE_ANON_KEY` come from `pickTarget()`, so they stay in `src/lib/supabase`,
as allow-list entries with that reason. Constants local to a function stay.
**A constant never holds translated text**: text stays a function, called at render
([lingui-message-conventions](../../kb/entries/lingui-message-conventions.md)).

## Baseline, at commit `fa88e98`

Measured with the TypeScript compiler API, non-test files only.

| | `src/` + `App.tsx` | `supabase/functions/` |
|---|---|---|
| Rule 1: named nested functions | 87, of which 82 read the enclosing scope and about 50 use setters or refs | 18 |
| Rule 1: render blocks over 10 lines | 14 | — |
| Rule 1: multi-statement JSX prop lambdas | 4 (`ItemRow`, `ListDetailScreen`, `SharingScreen` twice) | — |
| Rule 1: other inline callbacks (allowed, A2–A4) | about 500 | about 95 |
| Rule 2: declarations | 112 in 41 files, plus 42 components with inline props | 64 in 16 files |
| Rule 3: hooks in a `.tsx` file | 7, plus 41 `useStyles` blocks | — |
| Rule 4: extra components | 29 in 10 files | — |
| Rule 5: module-level `const` | 218 in 81 files: 147 `UPPER_SNAKE`, 41 `useStyles`, the rest mostly instances | 82 in 22 files, before exclusions |

Checks on the same commit: 75 suites and 1,706 tests pass; `npm run typecheck` and `npm run
i18n:check` pass; `npm run kb:audit` reports 97 entries, 0 errors, 19 warnings; `npx expo export
--platform web` builds in 14 s.

## Chat

D4 has consequences that every step inherits:

- `feat/ai-chat` holds step 7 of task 36: 39 code files, 5,344 added lines (`ContentCard`,
  `quarantine.ts`, `memory.ts`, `tools/content.ts`, `tools/refs.ts`). It is **not** in this branch,
  which forked at `6fadacb`. After this task it will not merge. Whatever is carried over from it,
  and the rework in `backlog/chat-refactoring.md`, is written to these rules on the new layout.
- Leave `feat/ai-chat` and `stash@{0}` untouched.
- `ai/tasks/36-ai-chat/description-step-7.md` to `-10.md` name old paths. Nobody edits `ai/tasks/**`.
  `path-map.json` (step 2) translates them.

## The gate

Every step passes all of this before it is done.

1. `npm run typecheck` exits 0.
2. `npx jest --silent`: the test count never falls. Full runs time out a rotating handful of tests
   (14, 4 and 1 in three runs at baseline). Run any failed suite alone: a timeout that passes alone
   is noise, and anything else is real
   ([jest-cold-cache-timeouts](../../kb/entries/jest-cold-cache-timeouts.md)).
3. `npm run i18n:check` passes. A moved message changes its `#:` origin, so run `npm run i18n:extract`
   then `npm run i18n:compile`, and prove nothing else moved: both of these print nothing.
   ```bash
   git diff -U0 -- 'src/locales/*/messages.po' | grep -E '^[-+]' | grep -vE '^(\+\+\+|---|[-+]#:)'
   git diff --stat -- 'src/locales/*/messages.ts'
   ```
   Message ids hash the English and `context`, so nothing needs translating. If either command
   prints a line, a message or comment changed: undo that, and **never run `scripts/translate.mjs`**.
4. `npm run kb:audit`: 0 errors. Ground-moved warnings may grow.
5. `npm run rules:check` passes, with this step's baseline entries gone from the allow-list.
6. `npx expo export --platform web --output-dir <scratchpad>/export-web` succeeds. Jest does not
   prove Metro resolves the new layout.
7. `ai/tasks/37-coding-rules/implementation-log-step-<n>.md` is written.

**The KB moves with the code, in the same commit.** 71 of 97 entries name `src/` paths and 63 of 95
`verify:` commands grep files under `src/`, often for exact text in one named file. A `verify:` that
fails after a move is re-pointed at the file where that text now lives. It is never deleted or
loosened. If the text is gone, the behaviour changed: the code is wrong, not the check. Follow
[WRITING.md](../../kb/WRITING.md) §4 and §7, and never edit `ai/tasks/**`. `/librarian deposit 37` is
the owner's to ask for, after step 9.

**Not needed, so not done:** no `site/free` page changes, since nothing public changed. No simulator
run unless the owner asks: check on web at 390×844 and ask before booting one. No paid chat run
(`scripts/chat-smoke.mjs`, or `scripts/chat-eval.mjs` on a real model): those are the owner's.

## Steps

Mechanical first and behavioural last, so each step's diff is one kind of change and can be reverted
alone.

| step | does | can break |
|---|---|---|
| 1 | the rules, the checker, the KB entry | nothing |
| 2 | moves every file into its folder, nothing else | imports, path-based tooling |
| 3 | Rule 2: types | nothing at runtime |
| 4 | Rule 5 and `useStyles`: constants and styles | tooling that reads source as text, import cycles |
| 5 | Rule 3 and 4: hooks and components | test mocks, silently |
| 6 | Rule 1: helpers and render blocks | captured values, Lingui |
| 7 | Rule 1: nine screen hooks | effect order, memoised rows, early returns |
| 8 | Rule 1: six provider hooks | ref timing |
| 9 | Rules 1, 2, 5 in `supabase/functions`, and closing | Deno imports |

## This step

### `scripts/code-rules.mjs`

Node ESM, importing `typescript` for its parser. It walks the scope in D5 and prints
`<file>:<line> <rule> <name>` for each violation of the rules above, plus a layout check: no
component directly in `src/components/` or `src/screens/` after step 2. `--report` prints counts per
rule. Exit 1 on any violation not in the allow-list.

`scripts/code-rules.allow.json` is a list of `{ file, rule, name, reason }`, with `reason` required.
Today's violations go in with `"reason": "baseline"`, so `rules:check` passes from the start and new
code cannot add to them. **A stale entry is an error**, so the list can only shrink. Each step
deletes its rule's baseline entries. After step 9 nothing says `baseline`, and every remaining entry
gives a real reason the owner has read.

`scripts/code-rules.test.ts`: one fixture per rule that passes and one that fails, each allowance
A1–A4 included, and a stale allow-list entry.

### The rules' home

Per D13: write the `coding-rules` entry from the sections above, add the `related:` link, and add to
`CLAUDE.md` the command under Commands and one Working-rules sentence.

## Files

- `scripts/code-rules.mjs`, `scripts/code-rules.allow.json`, `scripts/code-rules.test.ts` — new.
- `package.json` — `"rules:check": "node scripts/code-rules.mjs"`.
- `ai/kb/entries/coding-rules.md` — new. `ai/kb/entries/screens-take-navigation-props.md` — `related:`.
- `CLAUDE.md` — two lines.

No file under `src/` or `supabase/` changes in this step.

## Verification

1. The gate. Items 3 and 6 pass trivially here.
2. Add a violation of each rule to a copy of a real file in a scratchpad tree and confirm the checker
   names it. Delete one baseline violation the same way and confirm the stale-entry error.
3. `--report`'s counts agree with the baseline table, or the log explains the difference.
4. The `coding-rules` entry's `verify:` exits 0, and fails on the scratchpad copy (WRITING §5).
