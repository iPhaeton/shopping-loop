# Step 1 — implementation log: the rules and their checker

Date: 2026-11-06. Spec: [description-step-1.md](description-step-1.md). Branch `refactor/coding-rules`,
forked from `feat/ai-chat-dual` at `58934fc` (the owner's commit of the task files, one past the spec's
baseline `301db77`; no code differs). Nothing committed. No file under `src/` or `supabase/` changed.

User requests and answers, verbatim, in order:

1. "Implement step 1"
2. The plan approved as written, including the four departures below.

## What was built

- [scripts/code-rules.mjs](../../../scripts/code-rules.mjs): the checker, 0.4 s on the whole tree. Parses
  each file alone with `typescript`'s `createSourceFile`, with no type information. Exports `violationsIn`,
  `compare` and `inScope`. Reads the tree under `process.cwd()`, so a copy can be checked in place. The
  command line runs only when `process.argv[1]` is this script: no `.mjs` that a suite imports uses
  `import.meta`, and the guard keeps it that way.
- [scripts/code-rules.allow.json](../../../scripts/code-rules.allow.json): 890 entries in 112 files, one
  per line, grouped by rule so a step deletes a block. 888 say `baseline`. `SUPABASE_URL` and
  `SUPABASE_ANON_KEY` carry their real reason.
- [scripts/code-rules.test.ts](../../../scripts/code-rules.test.ts): 55 tests.
- `package.json` `rules:check`, `CLAUDE.md` (the command, one sentence), and the KB entry.

Rule ids are finer than the five rules, because the steps ask for these counts apart: `rule1-named`,
`rule1-render`, `rule1-lambda`, `rule1-state`, `rule2-type`, `rule2-props`, `rule3-hook`, `rule3-styles`,
`rule4`, `rule5`, `layout`. Names are `<owner>.<label>`, with no line number, and a repeat takes an
ordinal (`NotificationsScreen.useState#3`), so one more is a new breach while the others are listed.

**There is no flag to regenerate the list**, on purpose. The first one came from a throwaway script over
the checker's output with no list on disk. A missing list counts as empty, which fails loudly.

## Decisions: where the code departs from the description

Approved with the plan. `ai/tasks/**` is not edited, so this log and the
[coding-rules](../../kb/entries/coding-rules.md) entry are where they are recorded.

1. **A3 is any unnamed lambda at its call site.** The description lists collection, promise, timer and
   subscription calls, then says everything else breaks the rule, but about 90 real sites sit outside
   that list: lambdas passed to project functions (`inOrder`, `updateList`, `nextOf`, `eachItem`, `run`,
   `confirm`), `new Promise`, immediately invoked functions, effect cleanups, and object-literal members
   (`arrangeLists`' `text` and `stamp`, `createSseParser`'s `push` and `end`). The baseline table already
   counted them in "about 500 allowed". So an unnamed function fails only as `rule1-lambda` or
   `rule1-render`.
2. **The checker does not enforce the Layout sentence "`types.ts` and `constants.ts` import nothing but
   other types and constants".** Step 4 moves `serverMessages`' tables to a `constants.ts`, and they import
   `t` from Lingui, so the two disagree. Step 4's own grep (no import from `index` or a hook) covers the
   cycle risk the sentence was for, and the entry states that weaker rule.
3. **`layout` also covers the six providers and `RootNavigator`,** beyond this step's one line, because
   the Layout section and step 2 move them.
4. **A factory is decided by hand.** A named function in a plain function always fires, closure or not.
   The checker cannot tell a factory from a helper, and steps 6 and 9 both say to record what stays in the
   allow-list. So A1 passes mechanically only inside a hook.

A component is a module-level PascalCase function, or a const wrapping `memo` or `forwardRef`. JSX is not
required: `AccountLocale` has none. `TABLE` and the like are excluded by needing a lowercase letter.

## Counts against the baseline table

| | description | `--report` (`src` / `supabase`) | why |
|---|---|---|---|
| named nested | 87 / 18 | 119 / 18 | +35 `const x = useCallback(…)` in components, which the rule counts; −3 named render blocks (`renderCard` twice, `confirm`), reported once as `rule1-render` |
| render blocks | 14 | 14 | the same 14 sites |
| multi-statement JSX lambdas | 4 | 4 | the same 4 |
| state hooks in a screen or provider | — | 215 | new |
| type declarations | 112 / 64 | 90 / 55 | −13 `src/state/types.ts`, −10 `src/navigation/types.ts`, −9 `chat/adapters/types.ts`, all exempt; +1 `Page`, nested in a function in `reloadPages.ts`, which the old audit never walked |
| inline props | 42 | 43 | +1 `ChevronIcon`, `IconProps & { … }`, which the old audit missed |
| hooks in `.tsx` | 7 | 7 | |
| `themedStyles` | 41 | 41 | one is `Sky`'s `useFillStyles` |
| extra components | 29 | 30 | +1 `AccountLocale` in `App.tsx`, which returns `null` |
| constants | 147 `UPPER_SNAKE` / 82 raw | 147 / 56 | `src`: −1 `zoneCoords.ts`, a constants file, +1 `initialState`. `supabase`: exclusions applied |
| `layout` | — | 51 | new: every `.tsx` under `src/components`, `src/screens`, plus providers and `RootNavigator` |

## For the steps ahead

- **Step 2.** The list's `file` keys follow `path-map.json`, and all 51 `layout` entries go. `rule1-state`
  matches a screen or provider before and after the move, so its entries only change `file`.
- **Step 3.** Two more than the description counted: `ChevronIcon`'s props and `reloadPages.ts`'s `Page`.
- **Step 4.** `HILL` in `Horizon` calls `hillEdge(1)`. Moving it needs `hillEdge` to go too, or an entry with
  a reason. The same decision falls to step 9 for `TOOLS`, `PROMPT`, `ADAPTERS`, `PING` and `WAITING`.
- **Step 5.** The table omits `AccountLocale`. It moves with `ThemedStatusBar` and `ListsForSignedInUser`.
- **Step 6.** Verification 2 expects Rule 1's helper count at 0, but **`rule1-named` has no helper count**:
  it holds helpers and stateful handlers alike. Of its 119 under `src/`, 17 are in plain functions and 102
  in components. Read it as: `rule1-render` and `rule1-lambda` (the latter by step 7) at 0, no `src/` entry
  left under a plain function, and every remaining component entry a stateful handler for steps 7 and 8.
  Gate item 5 applies to those groups, not to all of `rule1-named`.
- **Steps 7 and 8.** Their tables' `useState`, `useRef` and `useCallback` columns came from a `grep` that
  also counted the import line, so several are one high (`SetNameScreen` is 3 and 1, not 4 and 2). The
  allow-list's `rule1-state` entries are the true counts.

## Problems hit

- **A fixture found a real bug.** `name` in the annotation `(row: { name: string })` counted as reading the
  hook's `name`, so a helper capturing nothing passed A1. `readsAny` now skips type nodes.
- `Set.prototype.difference` needs Node 22 and `package.json` pins no engine: replaced with a filter.
- My plan's "about 1,000 entries" and "`rule3-styles` may be 42" were estimates; they came to 890 and 41.
  `layout` came to 51, not the 55 I expected, because four files in `src/components/` are `.ts` modules.
- The working tree was clean at branch time: the owner had committed the task files and the
  `jest-cold-cache-timeouts` fix as `58934fc` moments before.

## Verification

1. `npx jest scripts/code-rules`: 55 pass. Each rule id passes and fails, A1–A4 included, the 10 against
   11 line boundary, a factory failing until listed, both scope limits, an ordinal, a stale entry, a
   repeated entry, and a missing reason.
2. A scratchpad copy (`src`, `App.tsx`, `supabase/functions`, `scripts`, `package.json`, `node_modules`
   linked) passed untouched, then named all 13 breaches added to real files, one or more per rule id:
   `AddBar.tsx`, `ago.ts`, `SetNameScreen.tsx`, a new `BreachRow.tsx`, `chat/loop.ts`. Exit 1. Removing
   `ago.ts`'s `MINUTE` gave `stale, delete it`, and stripping a `reason` gave `no reason`.
3. `--report`: the table above.
4. `coding-rules`' `verify:` exits 0 in the repo and 1 on the broken copy.
5. The gate:
   - `npm run typecheck`: 0.
   - `npx jest --silent`: 76 suites, 1,761 tests, all pass (1,706 + 55), no timeouts on this run.
   - `npm run i18n:check`: 0. No `.po` change.
   - `npm run kb:audit`: 98 entries, 0 errors, 20 warnings. The one new warning is `expo-sdk-version`,
     moved only by `package.json`'s new script line, which does not bear on it.
   - `npm run rules:check`: 0, 888 baseline entries left.
   - `npx expo export --platform web`: builds.

Not run, as the task says: simulator, paid chat, translation.

## KB

- **New:** [coding-rules](../../kb/entries/coding-rules.md), `convention`, `indexed: false` (`INDEX.md` is at
  its word budget), `verify: npm run rules:check`.
- **Changed:** [screens-take-navigation-props](../../kb/entries/screens-take-navigation-props.md), `related:`
  gains `coding-rules`, `last_verified` bumped.
