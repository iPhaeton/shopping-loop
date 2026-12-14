---
id: component-suite-earned-by-owned-logic
title: A component gets its own test suite only once it owns real logic — every other component is tested through its screen
type: convention
status: current
tags: [testing, components, architecture]
sources: [ai/tasks/18-share-by-name/implementation-log-step-1.md, ai/tasks/20-ux/implementation-log-step-1.md, ai/tasks/20-ux/implementation-log-step-3.md, ai/tasks/20-ux/implementation-log-step-4.md, ai/tasks/20-ux/implementation-log-step-5.md, src/components/UserAutocomplete/index.tsx, src/components/UserAutocomplete/index.test.tsx, ai/tasks/24-search-and-sort/implementation-log-step-3.md, src/components/useScrollReveal.ts, ai/tasks/47-invite-by-email/implementation-log-step-4.md, src/components/Notice/index.tsx, bb2f99d, ai/tasks/49-item-notes/implementation-log-step-3.md, ccac926]
last_verified: 2026-11-29
verify: test "$(find src/components -name '*.test.tsx')" = src/components/UserAutocomplete/index.test.tsx && grep -q 'Shows the whole note' src/screens/ListDetailScreen/index.test.tsx && grep -q 'setTimeout' src/components/UserAutocomplete/index.tsx && grep -q 'useFakeTimers' src/components/UserAutocomplete/index.test.tsx
related: [rntl-14-api-changes, queries-go-through-a11y-labels, supabase-client-module-boundary]
indexed: false
---

Every component under [src/components/](../../../src/components/) but one — `ItemRow` and its
`ItemNote`/`ItemEditor` (task 49), `ListRow`, the pickers, banners and buttons, task 20's `Band`,
`Horizon`, `Sky` and the icons, task 24's search and sort pieces, task 36's chat cards and
`ConsentSheet`, task 47's `Notice`, task 48's `PullRefresh` — is exercised only
through the screen that renders it; none has its own `.test.tsx`. Task 24's search and sort logic
went the `bands.ts` way below, into `src/state/arrange/index.ts` with its own `arrange.test.ts`. [UserAutocomplete](../../../src/components/UserAutocomplete/index.tsx),
added in step 18, is the first and only exception, and the reason is not "it's new" — it's that it owns
logic none of the others do: a debounce timer, a fetch, and an in-flight-response race (`cancelled`) — and since task 47 a no-match line shown only for the text the empty answer was for (`emptyFor`) — that a screen-level test
would have to reach through two layers of indirection and fake timers to exercise at all. Step 3's
six new components are purely presentational (colors and geometry from props and theme tokens),
which is why none of them earned a suite either, despite being the single biggest batch of new
components any step has added — the logic worth testing there (contrast, band color) lives in
[src/state/bands/index.ts](../../../src/state/bands/index.ts) instead, which has its own
`src/state/bands/index.test.ts`. Step 5's contrast rules went the same way, into `src/theme/index.test.ts`.
The one step-5 piece with state of its own, the `useKeyboardReveal` hook (keyboard events plus a
scroll offset), has no suite either: it was checked only on the iPhone 17e simulator, with the
keyboard up on every form. Task 25's `useScrollReveal` (a scroll offset and frame height, no
timer or fetch) is covered through `AccountScreen` the same way, and task 35's `StagingMarker` through
`App.tsx`'s screens — its one decision, `onStaging()`, lives and is tested in `src/lib/supabaseTarget/index.ts`.

**Task 49 tried an `ItemRow/index.test.tsx` and merged it into `ListDetailScreen`'s suite** after it
broke this entry's audit. The row owns no timer, fetch or async state; its note's fold
(`useItemNote`, a line count read off a hidden copy's layout) is a layout-measured flag, not async
logic, so the note's measuring and the pencil's editor are covered through the screen.

**The line is "does this component own async logic of its own," not "is it new" or "is it complex
to render."** `RolePicker` has real branching (three roles, a `labelFor` prop, disabled state) but
zero logic — every output is a pure function of its props and the active language — so `SharingScreen.test.tsx` covers it
completely by asserting what's on screen after a tap. `UserAutocomplete` cannot be covered that way:
proving the debounce fires once per pause, that a stale in-flight response is discarded when a newer
query supersedes it, and that `selected` clears the suggestion list, all need the fake-timer and
promise-ordering control a component-level suite gives you room to exercise precisely, without
`SharingScreen`'s other state (roster, roles, pending writes) as noise around every assertion.

**What to do:** a new component earns its own suite only when it owns a timer, a fetch, or comparable
async state — not for having more props or more render branches than its siblings. Reach for it, and
put the suite beside the component (`Component.test.tsx`), mocking the query module one layer down
exactly as a screen suite would
([supabase-client-module-boundary](supabase-client-module-boundary.md)). A purely presentational
component stays covered by its screen; giving it a redundant suite doubles the maintenance cost of a
label or copy change for no new coverage.
