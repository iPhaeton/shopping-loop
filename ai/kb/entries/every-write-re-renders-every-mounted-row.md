---
id: every-write-re-renders-every-mounted-row
title: Any write re-renders every mounted ItemRow and ListRow, memo or not, despite the code comments
type: gotcha
status: current
tags: [performance, state, react]
sources: [ai/tasks/37-coding-rules/implementation-log-step-7.md, src/state/useListWrites.ts]
last_verified: 2026-11-06
verify: test "$(grep -c '\[lists, enqueueOp\]' src/state/useListWrites.ts)" -ge 6
related: [writes-retry-from-an-outbox]
indexed: false
---

`ItemRow` and `ListRow` are `memo`, and it holds across a re-render that changes no row (switching
Search/Add mode, opening the rename bar: 0 row renders). It does **not** hold across a write: any
write to a list or item re-renders every mounted row of it. Two comments claim otherwise and are
wrong: `ItemRow`'s doc ("a tick on one row re-renders that row alone") and the one above `toggle` in
`src/screens/ListDetailScreen/useListDetailScreen.ts` ("`ItemRow`'s `memo` holds across renders").

**Why.** In `src/state/useListWrites.ts`, six of the seven writes (`renameList`, `addItem`,
`renameItem`, `toggleItem`, `setListDeleted`, `setItemDeleted`) are `useCallback`s over
`[lists, enqueueOp]`, because each reads `lists` for the role and the current row. Every write
changes `lists`, so those functions change, so the screen's `toggle`, `rename` and `setDeleted`
change, so every row gets new props. Only `createList` depends on `[enqueueOp]` alone.

**Measured** (render counter in the rows, browser, 2026-11-06, same before and after task 37 step 7's
hooks): one tick on a 3-item list, 10 row renders; one tick on a 405-item list with 157 rows
mounted, 304 row renders.

**What to do.** Do not lean on those comments when reasoning about long-list performance. Keeping
`memo` intact across a write would mean reading `lists` through a ref in `useListWrites`, a behaviour
change task 37 refused (decision D8: lift, never rewrite); it is the owner's to ask for. The comments
stay as they are for the same reason.

**`renderItem` needs no `useCallback`.** Without `strictMode`, `FlatList` calls `_renderer` on every
render (`const renderer = strictMode ? this._memoizedRenderer : this._renderer;` in
`node_modules/react-native/Libraries/Lists/FlatList.js`, and in `react-native-web`), so
`VirtualizedList` gets a new `renderItem` whatever the screen passes. Task 37 step 7 therefore
dropped the two `useCallback`s (the owner's call, an exception to D8), leaving an inline lambda in
`ListsScreen` and `ListDetailScreen`. A row's `memo` depends on its props, not on `renderItem`'s
identity.
