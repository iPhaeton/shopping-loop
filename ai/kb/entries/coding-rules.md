---
id: coding-rules
title: Seven coding rules say where code lives — no embedded functions, and types, hooks, components, constants, a component's functions and the chat function's classes each in their own files — and `npm run rules:check` enforces them
type: convention
status: current
tags: [conventions, layout, refactoring, hooks, types, constants, components, styles]
sources: [ai/tasks/36-ai-chat/implementation-log-step-7a.md, ai/tasks/37-coding-rules/description-step-1.md, ai/tasks/37-coding-rules/implementation-log-step-1.md, ai/tasks/37-coding-rules/implementation-log-step-3.md, ai/tasks/37-coding-rules/implementation-log-step-4.md, ai/tasks/37-coding-rules/implementation-log-step-5.md, ai/tasks/37-coding-rules/implementation-log-step-6.md, ai/tasks/37-coding-rules/implementation-log-step-7.md, ai/tasks/37-coding-rules/implementation-log-step-9.md, scripts/code-rules.mjs, scripts/code-rules.test.ts, scripts/code-rules.allow.json]
last_verified: 2026-11-26
verify: npm run rules:check
related: [screens-take-navigation-props, theme-tokens-only, lingui-message-conventions, queries-go-through-a11y-labels]
indexed: false
---

> **Not in `INDEX.md`, still true.** The `verify:` runs the checker, so a breach fails `kb:audit`. Reached
> from [screens-take-navigation-props](screens-take-navigation-props.md).

The owner set Rules 1–5 in task 37, Rule 6 in task 36 and Rule 7 on 2026-11-12 (no task step). [scripts/code-rules.mjs](../../../scripts/code-rules.mjs) parses
the code and prints `<file>:<line> <rule> <name>` for each breach; `--report` adds counts per rule.

**Scope.** Rules 1, 2 and 5 read `src/`, `App.tsx` and `supabase/functions/`. Rules 3, 4 and 7 read
`src/` and `App.tsx`, because only they say "in the UI". Rule 6 reads `supabase/functions/chat/` alone, where the
owner set it. `*.test.*`, `*.d.ts`, `src/locales/**` and
everything outside those roots (`scripts/`, `.maestro/`, `ai/`, root config) are exempt.

## Rule 1 — no embedded functions

A function nested in another breaks the rule unless it is one of these:

| | allowed | example |
|---|---|---|
| A1 | a named function in a custom hook that reads something the enclosing functions declare | `saveName` in `useAccountScreen` |
| A2 | a callback passed straight to a React hook, its cleanup, or a state updater | `useEffect(() => …)`, `setX((prev) => …)` |
| A3 | any unnamed lambda at its call site: a call or `new` argument, an immediately invoked function, a member of an object literal, or a JSX prop lambda of at most one statement | `.filter((x) => …)`, `inOrder(() => …)`, `{ text: (row) => row.name }` |
| A4 | a render lambda (`.map`, `renderItem`) of at most 10 lines | `renderItem={({ item }) => <ItemRow … />}` |
| A5 | anything else with a real reason in the allow-list | `createSseParser`'s closures over its buffer |

A3 is stricter than the checker: `scripts/code-rules.mjs` does not report a lambda that is returned
(`return (x) => …`), because `boundName()` finds no variable around it and `checkNested` treats it as
a call-site lambda. A returned lambda still breaches A3; bind callbacks with one-line lambdas in an
object literal instead (task 38's `Turn` does).

What fails:

- `rule1-named`: any named function in a component, however deep, `const x = useCallback(…)` included.
  In a hook, one that closes over nothing, since it can be hoisted. In a plain function, every one: a
  factory's closures are real, but the checker cannot tell a factory from a helper, so each one kept
  is an allow-list entry with its reason.
- `rule1-render`: a function holding JSX over 10 lines, named or not. It becomes a component.
- `rule1-lambda`: a JSX prop lambda of more than one statement. It becomes a named handler in a hook.
- `rule1-state`: a screen's or provider's `index.tsx` calling `useState`, `useRef`, `useEffect`,
  `useLayoutEffect`, `useCallback`, `useMemo` or `useReducer`. Those belong in its own
  `use<Screen>.ts`. Other components keep simple local state, and need a hook only when they would
  otherwise hold a named function.

**Lift, never rewrite.** Moving code to satisfy this rule keeps its statements in order and its
comments attached, and adds no `useCallback`, `useMemo` or `memo`.

## Rule 2 — types in `types.ts`

`rule2-type`: every `type`, `interface` and `enum`, inside a function too, lives in a `types.ts` or a
file holding nothing but types. `rule2-props`: a component's props are a named type, `Props`, never
inline. An inline annotation on anything but a component stays. Doc comments travel with their fields.

## Rule 3 — hooks in their own files

`rule3-hook`: no `.tsx` file defines a hook. A context object sits in the folder's `context.ts`, so
its hook and provider share it with no cycle. `rule3-styles`: `themedStyles(…)` is called only in a
`styles.ts`, because it returns a hook.

## Rule 4 — one component per file

`rule4`: the component named for the file or folder stays, and each other one moves, or takes an
allow-list entry saying why not. A PascalCase module-level function is a component even with no JSX:
`AccountLocale` returns `null`. A provider is a component.

## Rule 5 — constants in `constants.ts`

`rule5`: a module-level `const` with an `UPPER_SNAKE` name, whatever its value, and any other holding
pure literal data, lives in a `constants.ts` or a file holding nothing but constants. Functions and
runtime instances are not constants, and nor are constants local to a function. A value built only
from other constants is one. One computed from the environment at import is not, so `SUPABASE_URL`
and `SUPABASE_ANON_KEY` stay in `src/lib/supabase` on the allow-list.

**A constant never holds translated text.** Text stays a function, called at render
([lingui-message-conventions](lingui-message-conventions.md)). A table of such functions moves like
any other `UPPER_SNAKE` value, which is why a `constants.ts` may import Lingui's `t`. Neither it nor a
`types.ts` imports an `index` or a hook, `import type` included: the owner allows no import cycle, and
a constant could read as `undefined` through one. A `utils` file never imports its `index` either. So what is derived from something staying in `index`
stays too, on the allow-list: the type `TargetName`, and `HILL` in `Horizon/index.tsx`, built by `hillEdge`. `hillEdge` lives in `Horizon/utils.ts`, which imports `HILL_EDGE` from `constants.ts`; `HILL` in `constants.ts` would import `utils.ts` and close a cycle. The checker does
not test this: `git grep -nE "from '(\./(index|use)|.*/index\.ts')" -- 'src/*/constants.ts' 'src/*/types.ts'
'supabase/functions/*/constants.ts' 'supabase/functions/*/types.ts'` does.

## Rule 6 — one class per file in `supabase/functions/chat`

The owner, 2026-11-09: "when a class is defined, it should be defined in a separate file". `rule6-class`: a class
is declared at module level in `<Class>.ts` beside the module using it (`tools/handles/HandleMap.ts`,
`adapters/ModelFailure.ts`); a second class, a class expression or one inside a function fails. `rule6-export`: that
file exports nothing else but types, which Rule 2 moves anyway. Helpers the class keeps to itself stay with it, and
importers point at the file. `AppleFailure`, in `supabase/functions/_shared/apple/`, is outside the rule.

## Rule 7 — a component's functions in `utils.ts`

The owner, 2026-11-12: "All the functions defined in index.ts should be moved out to a separate file called
utils.ts." Asked for a scope, he chose **component folders only**. `rule7-utils`: a component's `index.tsx` keeps
its components, and every other module-level function in it lives in `utils.ts` beside it, `utils.tsx` when one
returns JSX. `checkUi` applies it to any `index.tsx` under the UI roots; `App.tsx` and the icons are not `index.tsx`.
A hook there is `rule3-hook`'s breach, not reported twice. He rejected every `index` file (the functions of a
`src/lib` or `src/state` module *are* the module, and `supabase/functions` is another world) and component-plus-hook
folders, so `withinLoadedRange` in `useHydration` and `single` in `usePaging` stay.

**Why `utils.tsx` exists.** `RootNavigator`'s `screensFor` returns `Stack.Screen` elements, and React Navigation
accepts only `Screen`, `Group` or a fragment as a navigator's direct child, so it cannot become a component. The
`Stack` object moved into `src/navigation/RootNavigator/utils.tsx` with it, because a `utils` file never imports
its `index`.

Helpers using Lingui import `t` from `@lingui/core/macro` (the global `i18n`), not `useLingui()`'s; the component
calling them still calls `useLingui()`, which re-renders it on a language switch.

## Layout

```
src/components/AddBar/
  index.tsx         the component, and the only one in the file
  utils.ts          every other function of index.tsx (`utils.tsx` if one returns JSX)
  types.ts          Props and any other type
  constants.ts
  styles.ts         const useStyles = themedStyles(…)
  useAddBar.ts      its hook, when it has one
  index.test.tsx    its suite, when it has one
```

`layout`: every component sits in a folder's `index.tsx`, under `src/components/`, `src/screens/` or
`src/state/`, plus `src/navigation/RootNavigator/`. The exceptions are `App.tsx`, which `index.ts`
registers, and the icons, each `src/components/icons/<Name>.tsx` behind a barrel `index.ts`.

- A sub-component with one parent lives in that parent's folder; one with two or more lives in
  `src/components/<Name>/`. Its own styles and constants go with it; shared ones stay with the parent.
- In a component folder a hoisted helper goes to `utils.ts`, shared by the folder's files; there is no `helpers.ts`. One hoisted out of a non-index file (a hook's `use<X>.ts`, a `src/lib` module) stays in that file.
- `index` re-exports nothing but that icon barrel. Consumers import `…/types` and `…/constants`
  directly, or constants land back on a module tests `jest.mock`.
- A module with no component gets a folder only when it has something to split. Same-named constants
  stay per folder and are never merged.
- Under `supabase/functions/`, Deno resolves no directory index and needs the extension, so an import
  spells out `'./db/index.ts'`, and each function's entry point stays `<name>/index.ts`.

## The allow-list

[scripts/code-rules.allow.json](../../../scripts/code-rules.allow.json) lists `{ file, rule, name,
reason }`. A name carries no line number, so it survives the code around it changing; a repeat takes
an ordinal (`ListsScreen.useState#3`), so one more is still a new breach.

**It can only shrink.** An entry matching nothing is an error, so whoever fixes a breach deletes its
entry. There is no flag to regenerate the file: a new breach gets fixed, or gets an entry whose reason
says why it must stay. "Only if necessary" in Rules 1 and 4 is that reason.

A `baseline` reason marks existing code task 37 has yet to refactor. New code never gets one. Only the
six providers' entries are left: the owner put off step 8, their hooks, on 2026-11-06.
